import { useState } from 'react';
import { Button, Input, Select, cn } from '@fate-platform/ui';

/** 出生信息统一类型(与 Stage 0 FortuneChartInput 对齐,供后续紫微/占星复用) */
export interface BirthInput {
  birthDate: string;
  birthTime: string;
  birthPlace: string;
  gender?: 'male' | 'female' | 'other';
  timezone?: string;
  useTrueSolarTime?: boolean;
}

export interface BirthInputFormProps {
  onSubmit: (input: BirthInput) => void;
  /** 表单状态(loading 时禁用) */
  disabled?: boolean;
  className?: string;
}

interface FieldErrors {
  birthDate?: string;
  birthTime?: string;
  birthPlace?: string;
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00`);
  return !Number.isNaN(d.getTime());
}

function isValidTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

/**
 * BirthInputForm — 出生信息表单(可复用:八字/紫微/西洋占星)
 *
 * 字段:
 * - 出生日期 * (input type=date)
 * - 出生时间 * (input type=time)
 * - 出生地点 * (文本,去除首尾空格)
 * - 性别(条件字段,八字当前显示)
 * - 高级设置(折叠):时区 / 真太阳时 —— 仅 Prototype UI,不参与计算
 *
 * 无障碍:label htmlFor 关联、aria-describedby、aria-invalid、错误非纯颜色。
 */
export function BirthInputForm({ onSubmit, disabled = false, className }: BirthInputFormProps) {
  const [birthDate, setBirthDate] = useState('');
  const [birthTime, setBirthTime] = useState('');
  const [birthPlace, setBirthPlace] = useState('');
  const [gender, setGender] = useState<'' | 'male' | 'female' | 'other'>('');
  const [timezone, setTimezone] = useState('Asia/Shanghai');
  const [useTrueSolarTime, setUseTrueSolarTime] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const nextErrors: FieldErrors = {};
    if (!birthDate) {
      nextErrors.birthDate = '请填写出生日期';
    } else if (!isValidDate(birthDate)) {
      nextErrors.birthDate = '日期格式无效';
    }
    if (!birthTime) {
      nextErrors.birthTime = '请填写出生时间';
    } else if (!isValidTime(birthTime)) {
      nextErrors.birthTime = '时间格式无效';
    }
    if (!birthPlace.trim()) {
      nextErrors.birthPlace = '请填写出生地点';
    }

    setErrors(nextErrors);

    const firstErrorKey = (['birthDate', 'birthTime', 'birthPlace'] as const).find(
      (k) => nextErrors[k],
    );
    if (firstErrorKey) {
      document.getElementById(`birth-${firstErrorKey}`)?.focus();
      return;
    }

    onSubmit({
      birthDate,
      birthTime,
      birthPlace: birthPlace.trim(),
      gender: gender || undefined,
      timezone,
      useTrueSolarTime,
    });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className={cn('flex flex-col gap-5', className)}>
      <div className="grid gap-5 md:grid-cols-2">
        <Input
          id="birth-birthDate"
          label="出生日期 *"
          type="date"
          value={birthDate}
          onChange={(e) => setBirthDate(e.target.value)}
          error={errors.birthDate}
          disabled={disabled}
          aria-required="true"
        />
        <Input
          id="birth-birthTime"
          label="出生时间 *"
          type="time"
          value={birthTime}
          onChange={(e) => setBirthTime(e.target.value)}
          error={errors.birthTime}
          disabled={disabled}
          aria-required="true"
        />
        <Input
          id="birth-birthPlace"
          label="出生地点 *"
          type="text"
          value={birthPlace}
          onChange={(e) => setBirthPlace(e.target.value)}
          placeholder="例如:江苏 南京"
          error={errors.birthPlace}
          disabled={disabled}
          aria-required="true"
        />
        <Select
          id="birth-gender"
          label="性别(可选)"
          value={gender}
          onChange={(e) => setGender(e.target.value as 'male' | 'female' | 'other' | '')}
          placeholder="选择性别"
          disabled={disabled}
          options={[
            { value: 'male', label: '男' },
            { value: 'female', label: '女' },
            { value: 'other', label: '其他' },
          ]}
        />
      </div>

      {/* 高级设置(仅 Prototype UI,不参与计算) */}
      <div>
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          aria-expanded={showAdvanced}
          className="text-label font-medium text-text-secondary transition-colors duration-fast ease-ink hover:text-text-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-focus rounded-sm"
        >
          {showAdvanced ? '收起' : '展开'}高级设置
        </button>
        {showAdvanced ? (
          <div className="mt-3 flex flex-col gap-4 rounded-xl border border-border bg-surface-raised p-4">
            <Input
              id="birth-timezone"
              label="时区"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              disabled={disabled}
              hint="当前仅界面原型,不参与真实计算"
            />
            <label className="flex items-center gap-3 text-body-sm text-text-secondary">
              <input
                type="checkbox"
                checked={useTrueSolarTime}
                onChange={(e) => setUseTrueSolarTime(e.target.checked)}
                disabled={disabled}
                className="h-4 w-4 accent-[var(--color-seal)]"
              />
              使用真太阳时
            </label>
            <p className="text-caption text-text-muted">
              真太阳时在 Stage 3-A 暂未实现:启用后提交将被拒绝,请保持关闭。
            </p>
          </div>
        ) : null}
      </div>

      <div>
        <Button type="submit" size="lg" disabled={disabled || undefined}>
          {disabled ? '正在生成…' : '生成命盘'}
        </Button>
      </div>
    </form>
  );
}