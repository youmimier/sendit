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
    acceptAllDevices?: boolean;
    optionalServices?: Array<number | string>;
  }): Promise<BleDeviceLike>;
}

export type BleEnvKind = 'supported' | 'wechat' | 'ios_browser' | 'unsupported';

export function isWebBluetoothSupported(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { bluetooth?: NavigatorBluetoothLike };
  return typeof nav.bluetooth?.requestDevice === 'function';
}

/** 诊断当前手机/浏览器是否支持网页蓝牙直连，给出精准原因 */
export function detectBleEnvironment(): { kind: BleEnvKind; label: string; detail: string } {
  if (typeof navigator === 'undefined') {
    return { kind: 'unsupported', label: '非浏览器环境', detail: '请在手机或电脑浏览器中打开。' };
  }
  const ua = navigator.userAgent || '';
  if (/MicroMessenger/i.test(ua)) {
    return {
      kind: 'wechat',
      label: '微信内置浏览器',
      detail: '微信内置浏览器禁止网页调用系统蓝牙。Android 请点右上角「在浏览器中打开（Chrome/Edge）」，iPhone 请使用下方「快捷指令 / 文件导入 / 日历提醒」。',
    };
  }
  if (isWebBluetoothSupported()) {
    return {
      kind: 'supported',
      label: '支持 BLE 蓝牙直连',
      detail: '请先在手表/手环端开启「心率广播」（佳明/高驰/华为/小米手环 8·9 及蓝牙心率带），然后点击下方扫描配对。',
    };
  }
  if (/iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
    return {
      kind: 'ios_browser',
      label: 'iOS / Safari 浏览器限制',
      detail: '苹果系统安全策略禁止所有 iOS 网页调用蓝牙（Web Bluetooth）。iPhone 推荐用下方「快捷指令自动同步」「导入 .gpx/.tcx 文件」或「.ics 同步手表日历提醒」。',
    };
  }
  return {
    kind: 'unsupported',
    label: '当前浏览器不支持网页蓝牙',
    detail: '建议使用 Android Chrome / Edge 或电脑 Chrome 进行蓝牙心率直连，或直接使用文件导入与日历提醒。',
  };
}

export interface BleHeartRateConnection {
  deviceName: string;
  disconnect: () => void;
}

/** 连接支持标准 BLE 心率广播的运动手表、手环或心率带（支持兼容全设备扫描模式） */
export async function connectBleHeartRate(
  onSample: (sample: ParsedBleHeartRate) => void,
  onDisconnect?: () => void,
  options?: { acceptAll?: boolean },
): Promise<BleHeartRateConnection> {
  if (!isWebBluetoothSupported()) {
    throw new Error(detectBleEnvironment().detail);
  }
  const nav = navigator as Navigator & { bluetooth: NavigatorBluetoothLike };
  const device = await nav.bluetooth.requestDevice(
    options?.acceptAll
      ? { acceptAllDevices: true, optionalServices: [BLE_HEART_RATE_SERVICE] }
      : { filters: [{ services: [BLE_HEART_RATE_SERVICE] }] },
  );
  if (!device.gatt) {
    throw new Error('未检测到设备 GATT 服务，请确认手表/手环已开启「心率广播」');
  }

  const server = await device.gatt.connect();
  let service: BleServiceLike;
  try {
    service = await server.getPrimaryService(BLE_HEART_RATE_SERVICE);
  } catch {
    throw new Error('该设备未广播标准蓝牙心率服务（0x180D），请先在手表/手环设置中开启「心率广播」，或改用文件导出导入。');
  }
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
