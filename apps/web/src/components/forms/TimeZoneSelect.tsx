'use client';

import { useState } from 'react';

export interface TimeZoneSelectProps {
  value: string;
  onChange: (tz: string) => void;
  id?: string;
  label?: string;
  helperText?: string;
}

/** 常见时区(中国大陆及主要用户常用;IANA 标识) */
const COMMON_ZONES = [
  { value: 'Asia/Shanghai', label: '北京时间 (UTC+8)' },
  { value: 'Asia/Hong_Kong', label: '香港时间 (UTC+8)' },
  { value: 'Asia/Taipei', label: '台北时间 (UTC+8)' },
  { value: 'Asia/Singapore', label: '新加坡时间 (UTC+8)' },
  { value: 'Asia/Tokyo', label: '东京时间 (UTC+9)' },
  { value: 'Asia/Seoul', label: '首尔时间 (UTC+9)' },
  { value: 'Europe/London', label: '伦敦时间 (UTC+0)' },
  { value: 'Europe/Paris', label: '巴黎时间 (UTC+1)' },
  { value: 'America/New_York', label: '纽约时间 (UTC-5)' },
  { value: 'America/Los_Angeles', label: '洛杉矶时间 (UTC-8)' },
  { value: 'Australia/Sydney', label: '悉尼时间 (UTC+10)' },
  { value: 'UTC', label: 'UTC 协调世界时' },
];

/**
 * TimeZoneSelect — 时区选择(Stage 8-F,§41)
 * 普通用户不面对裸 IANA 输入:常见时区下拉 + 「其他」高级输入。
 * 值仍然是 IANA 标识字符串 → 服务端契约零变化。
 */
export function TimeZoneSelect({ value, onChange, id, label = '出生时区', helperText }: TimeZoneSelectProps) {
  const inCommon = COMMON_ZONES.some((z) => z.value === value);
  // 常见时区 → 直接在下拉中显示;非常见时区 → 显示「其他时区(高级)」+ IANA 输入
  const [custom, setCustom] = useState(!inCommon);
  const [customValue, setCustomValue] = useState(value);

  return (
    <div>
      <span className="text-label font-medium text-text-primary">{label}</span>
      <select
        id={id}
        value={custom ? '__custom__' : value}
        onChange={(e) => {
          const v = e.target.value;
          if (v === '__custom__') {
            setCustom(true);
            setCustomValue(value || 'Asia/Shanghai');
          } else {
            onChange(v);
          }
        }}
        className="mt-1 w-full rounded-lg border border-border bg-surface-raised px-3 py-2 text-body text-text-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-focus"
      >
        {COMMON_ZONES.map((z) => (
          <option key={z.value} value={z.value}>{z.label}</option>
        ))}
        <option value="__custom__">其他时区(高级)</option>
      </select>
      {custom ? (
        <div className="mt-2">
          <input
            type="text"
            value={customValue}
            onChange={(e) => {
              setCustomValue(e.target.value);
              onChange(e.target.value);
            }}
            placeholder="例如 Asia/Kolkata"
            className="w-full rounded-lg border border-border bg-surface-raised px-3 py-2 text-body text-text-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-focus"
          />
          <p className="mt-1 text-label text-text-muted">IANA 时区标识(仅少数用户需要;不确定请使用上面默认选项)</p>
        </div>
      ) : null}
      {helperText ? <p className="mt-1 text-label text-text-muted">{helperText}</p> : null}
    </div>
  );
}
