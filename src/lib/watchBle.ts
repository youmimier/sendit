/**
 * Web Bluetooth 标准心率服务 (GATT 0x180D / 0x2A37) 封装。
 * 支持佳明 Garmin / 高驰 COROS / 华为 / Polar / Apple Watch (HeartCast/ECHO) 蓝牙心率广播。
 * 在不支持 Web Bluetooth 的浏览器（如 iOS Safari）中优雅降级，绝不抛错。
 */

export const BLE_HEART_RATE_SERVICE = 0x180d;
export const BLE_HEART_RATE_MEASUREMENT = 0x2a37;

export interface ParsedBleHeartRate {
  bpm: number;
  sensorContact?: boolean;
}

/** 按 Bluetooth SIG GATT 0x2A37 规范解析心率测量特征值 */
export function parseHeartRateMeasurement(view: DataView): ParsedBleHeartRate | null {
  if (view.byteLength < 2) return null;
  const flags = view.getUint8(0);
  const isUint16 = (flags & 0x01) !== 0;
  let bpm: number;
  if (isUint16) {
    if (view.byteLength < 3) return null;
    bpm = view.getUint16(1, true);
  } else {
    bpm = view.getUint8(1);
  }
  if (!Number.isFinite(bpm) || bpm < 30 || bpm > 245) return null;

  const contactSupported = (flags & 0x04) !== 0;
  const sensorContact = contactSupported ? (flags & 0x02) !== 0 : undefined;
  return { bpm, sensorContact };
}

interface BleCharacteristicLike {
  value: DataView | null;
  startNotifications(): Promise<BleCharacteristicLike>;
  stopNotifications(): Promise<BleCharacteristicLike>;
  addEventListener(type: string, listener: (ev: Event) => void): void;
  removeEventListener(type: string, listener: (ev: Event) => void): void;
}

interface BleServiceLike {
  getCharacteristic(uuid: number | string): Promise<BleCharacteristicLike>;
}

interface BleGattServerLike {
  connected: boolean;
  connect(): Promise<BleGattServerLike>;
  disconnect(): void;
  getPrimaryService(uuid: number | string): Promise<BleServiceLike>;
}

interface BleDeviceLike {
  name?: string;
  gatt?: BleGattServerLike;
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
}

interface NavigatorBluetoothLike {
  requestDevice(options: {
    filters?: Array<{ services: Array<number | string> }>;
    optionalServices?: Array<number | string>;
  }): Promise<BleDeviceLike>;
}

export function isWebBluetoothSupported(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { bluetooth?: NavigatorBluetoothLike };
  return typeof nav.bluetooth?.requestDevice === 'function';
}

export interface BleHeartRateConnection {
  deviceName: string;
  disconnect: () => void;
}

/** 连接支持标准 BLE 心率广播的运动手表或心率带 */
export async function connectBleHeartRate(
  onSample: (sample: ParsedBleHeartRate) => void,
  onDisconnect?: () => void,
): Promise<BleHeartRateConnection> {
  if (!isWebBluetoothSupported()) {
    throw new Error('当前浏览器暂不支持 Web Bluetooth（建议 Android Chrome / 桌面 Chrome，iPhone 可用表端模拟或快捷指令同步）');
  }
  const nav = navigator as Navigator & { bluetooth: NavigatorBluetoothLike };
  const device = await nav.bluetooth.requestDevice({
    filters: [{ services: [BLE_HEART_RATE_SERVICE] }],
  });
  if (!device.gatt) {
    throw new Error('未检测到设备 GATT 心率服务');
  }

  const server = await device.gatt.connect();
  const service = await server.getPrimaryService(BLE_HEART_RATE_SERVICE);
  const char = await service.getCharacteristic(BLE_HEART_RATE_MEASUREMENT);

  const handleValue = (ev: Event) => {
    const target = ev.target as BleCharacteristicLike | null;
    const view = target?.value;
    if (!view) return;
    const parsed = parseHeartRateMeasurement(view);
    if (parsed) onSample(parsed);
  };

  const handleDisconnected = () => {
    onDisconnect?.();
  };

  char.addEventListener('characteristicvaluechanged', handleValue);
  device.addEventListener('gattserverdisconnected', handleDisconnected);
  await char.startNotifications();

  return {
    deviceName: device.name?.trim() || '蓝牙心率设备',
    disconnect: () => {
      try {
        char.removeEventListener('characteristicvaluechanged', handleValue);
        device.removeEventListener('gattserverdisconnected', handleDisconnected);
        void char.stopNotifications().catch(() => {});
        if (device.gatt?.connected) device.gatt.disconnect();
      } catch {
        /* 清理忽略 */
      }
    },
  };
}
