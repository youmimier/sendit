import { useMemo, useState } from 'react';
import {
  GYM_BRANDS,
  GYM_CITIES,
  GYM_DIRECTORY,
  searchGyms,
  type GymDirectoryItem,
} from '@/lib/gymDirectory';
import { Sheet, haptic } from '@/ui';
import s from './BananaStorePickerSheet.module.css';

export interface BananaStorePickerSheetProps {
  open: boolean;
  selected?: string;
  onClose: () => void;
  onSelect: (store: GymDirectoryItem) => void;
}

const LAST_CITY_KEY = 'sendit.lastGymCity';

function readLastCity(): string {
  try {
    const saved = localStorage.getItem(LAST_CITY_KEY);
    if (saved && (saved === 'all' || GYM_CITIES.some((c) => c.city === saved))) {
      return saved;
    }
  } catch {
    /* 忽略隐身模式 storage 限制 */
  }
  return 'all';
}

function saveLastCity(city: string): void {
  try {
    localStorage.setItem(LAST_CITY_KEY, city);
  } catch {
    /* 忽略隐身模式 storage 限制 */
  }
}

/** 全国热门攀岩 / 抱石馆目录速选抽屉（按城市 + 品牌 + 关键词实时筛选，纯离线，自动记住常用城市） */
export default function BananaStorePickerSheet({
  open,
  selected,
  onClose,
  onSelect,
}: BananaStorePickerSheetProps) {
  const [city, setCity] = useState<string>(() => readLastCity());
  const [brand, setBrand] = useState<string>('all');
  const [query, setQuery] = useState('');

  const pickCity = (next: string) => {
    haptic('light');
    setCity(next);
    saveLastCity(next);
  };

  const filtered = useMemo(
    () => searchGyms(query, city, brand),
    [query, city, brand],
  );

  return (
    <Sheet
      open={open}
      onClose={onClose}
      surface="paper"
      title="全国热门岩馆目录"
      subtitle={`覆盖 ${GYM_CITIES.length} 城 · ${GYM_DIRECTORY.length} 家知名岩馆 · 未收录可手输`}
    >
      <div className={s.body}>
        <div className={s.searchWrap}>
          <input
            type="search"
            className={s.searchInput}
            value={query}
            placeholder="搜岩馆、品牌、城市或标签（如 岩舞 / K板）"
            aria-label="搜索全国热门岩馆"
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button
              type="button"
              className={s.clearBtn}
              aria-label="清空搜索"
              onClick={() => setQuery('')}
            >
              ×
            </button>
          )}
        </div>

        <div className={s.cityRow} role="tablist" aria-label="按城市筛选岩馆">
          <button
            type="button"
            role="tab"
            aria-selected={city === 'all'}
            className={`${s.cityChip} ${city === 'all' ? s.cityChipOn : ''}`}
            onClick={() => pickCity('all')}
          >
            全部城市 {GYM_DIRECTORY.length}
          </button>
          {GYM_CITIES.map((c) => (
            <button
              key={c.city}
              type="button"
              role="tab"
              aria-selected={city === c.city}
              className={`${s.cityChip} ${city === c.city ? s.cityChipOn : ''}`}
              onClick={() => pickCity(c.city)}
            >
              {c.cityName} {c.count}
            </button>
          ))}
        </div>

        <div className={s.brandRow} role="tablist" aria-label="按品牌筛选岩馆">
          <button
            type="button"
            role="tab"
            aria-selected={brand === 'all'}
            className={`${s.brandChip} ${brand === 'all' ? s.brandChipOn : ''}`}
            onClick={() => {
              haptic('light');
              setBrand('all');
            }}
          >
            全部品牌
          </button>
          {GYM_BRANDS.map((b) => (
            <button
              key={b.brand}
              type="button"
              role="tab"
              aria-selected={brand === b.brand}
              className={`${s.brandChip} ${brand === b.brand ? s.brandChipOn : ''}`}
              onClick={() => {
                haptic('light');
                setBrand(b.brand);
              }}
            >
              {b.brand}
            </button>
          ))}
        </div>

        <div className={s.list} role="list">
          {filtered.length === 0 ? (
            <p className={s.empty}>
              没有匹配{query ? `「${query}」` : '当前筛选'}的岩馆，可以直接在输入框手动填写岩馆名。
            </p>
          ) : (
            filtered.map((store) => {
              const isSelected = selected?.trim() === store.name;
              const isPlus = store.name.startsWith('BANANA+');
              return (
                <button
                  key={store.id}
                  type="button"
                  role="listitem"
                  className={`${s.storeCard} ${isSelected ? s.storeCardOn : ''}`}
                  onClick={() => {
                    haptic('medium');
                    onSelect(store);
                    onClose();
                  }}
                >
                  <div className={s.storeHead}>
                    <span className={s.storeName}>
                      {isPlus ? (
                        <span className={s.plusBadge}>PLUS</span>
                      ) : store.brand !== '特色名馆' ? (
                        <span className={s.brandBadge}>{store.brand}</span>
                      ) : null}
                      <span className={s.storeTitle}>{store.name}</span>
                    </span>
                    <span className={s.cityTag}>{store.cityName}</span>
                  </div>

                  <div className={s.storeMeta}>
                    {store.area ? <span className={s.area}>{store.area}㎡</span> : null}
                    <span className={s.hours}>{store.hours || store.address}</span>
                  </div>

                  {store.labels.length > 0 && (
                    <div className={s.tags}>
                      {store.labels.slice(0, 4).map((tag) => (
                        <span key={tag} className={s.tag}>{tag}</span>
                      ))}
                    </div>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </Sheet>
  );
}
