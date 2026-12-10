import { useMemo, useState } from 'react';
import {
  BANANA_CITIES,
  BANANA_STORES,
  searchBananaStores,
  type BananaStore,
} from '@/lib/bananaStores';
import { Sheet, haptic } from '@/ui';
import s from './BananaStorePickerSheet.module.css';

export interface BananaStorePickerSheetProps {
  open: boolean;
  selected?: string;
  onClose: () => void;
  onSelect: (store: BananaStore) => void;
}

/** 香蕉攀岩全国 36 家官方门店速选抽屉（按城市分组 + 实时关键词筛选，纯离线） */
export default function BananaStorePickerSheet({
  open,
  selected,
  onClose,
  onSelect,
}: BananaStorePickerSheetProps) {
  const [city, setCity] = useState<string>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(
    () => searchBananaStores(query, city),
    [query, city],
  );

  return (
    <Sheet
      open={open}
      onClose={onClose}
      surface="paper"
      title="香蕉攀岩官方门店"
      subtitle={`全国 ${BANANA_CITIES.length} 城 · ${BANANA_STORES.length} 家在营岩馆`}
    >
      <div className={s.body}>
        <div className={s.searchWrap}>
          <input
            type="search"
            className={s.searchInput}
            value={query}
            placeholder="搜门店、城市、地址或标签（如 K板 / 高墙）"
            aria-label="搜索香蕉攀岩门店"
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

        <div className={s.cityRow} role="tablist" aria-label="按城市筛选门店">
          <button
            type="button"
            role="tab"
            aria-selected={city === 'all'}
            className={`${s.cityChip} ${city === 'all' ? s.cityChipOn : ''}`}
            onClick={() => {
              haptic('light');
              setCity('all');
            }}
          >
            全部 {BANANA_STORES.length}
          </button>
          {BANANA_CITIES.map((c) => (
            <button
              key={c.city}
              type="button"
              role="tab"
              aria-selected={city === c.city}
              className={`${s.cityChip} ${city === c.city ? s.cityChipOn : ''}`}
              onClick={() => {
                haptic('light');
                setCity(c.city);
              }}
            >
              {c.cityName} {c.count}
            </button>
          ))}
        </div>

        <div className={s.list} role="list">
          {filtered.length === 0 ? (
            <p className={s.empty}>没有匹配「{query}」的香蕉攀岩门店，可以直接手动输入岩馆名。</p>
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
                      {isPlus && <span className={s.plusBadge}>PLUS</span>}
                      {store.name}
                    </span>
                    <span className={s.cityTag}>{store.cityName}</span>
                  </div>

                  <div className={s.storeMeta}>
                    {store.area ? <span className={s.area}>{store.area}㎡</span> : null}
                    {store.hours ? <span className={s.hours}>{store.hours}</span> : null}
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
