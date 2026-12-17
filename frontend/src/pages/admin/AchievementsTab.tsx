import { useEffect, useMemo, useState } from 'react'
import {
  adminAchievements,
  adminCreateAchievement,
  adminDeleteAchievement,
  adminUpdateAchievement,
  type CustomAchievement,
  type CustomAchievementConditionField,
  type CustomAchievementConditionType,
  type CustomAchievementsMeta,
} from '../../api'
import { AchievementBadge, ACHIEVEMENT_TIER_LABELS } from '../../components/AchievementBadge'
import type { AchievementTier } from '../../api'

const TARGET_IGNORED = new Set(['perfect_lesson', 'task_solved', 'comeback'])

type FormState = {
  name: string
  description: string
  hint: string
  tier: AchievementTier
  icon: string
  stars: number
  mode: 'normal' | 'retry' | 'missable'
  is_secret: boolean
  is_active: boolean
  condition_type: string
  condition_target: number
  condition_extra: Record<string, any>
}

function defaultsForCondition(
  condition: CustomAchievementConditionType | undefined,
): Pick<FormState, 'condition_type' | 'condition_target' | 'condition_extra'> {
  const extra: Record<string, any> = {}
  for (const field of condition?.extra_fields || []) {
    if (field.default !== undefined) extra[field.name] = field.default
  }
  return {
    condition_type: condition?.type || 'solved',
    condition_target: condition?.target_default ?? 1,
    condition_extra: extra,
  }
}

function emptyForm(meta: CustomAchievementsMeta | null): FormState {
  const first = meta?.condition_types?.[0]
  return {
    name: '',
    description: '',
    hint: '',
    tier: 'common',
    icon: 'star',
    stars: 10,
    mode: first?.suggest_missable ? 'missable' : 'normal',
    is_secret: false,
    is_active: true,
    ...defaultsForCondition(first),
  }
}

function formFromItem(item: CustomAchievement): FormState {
  return {
    name: item.name || '',
    description: item.description || '',
    hint: item.hint || '',
    tier: item.tier,
    icon: item.icon || 'star',
    stars: item.stars ?? 0,
    mode: item.mode,
    is_secret: !!item.is_secret,
    is_active: !!item.is_active,
    condition_type: item.condition_type,
    condition_target: item.condition_target ?? 1,
    condition_extra: { ...(item.condition_extra || {}) },
  }
}

function ExtraField({
  field,
  value,
  meta,
  onChange,
}: {
  field: CustomAchievementConditionField
  value: any
  meta: CustomAchievementsMeta
  onChange: (value: any) => void
}) {
  const label = (
    <label className="ach-form-label">
      {field.label}
      {field.required ? ' *' : ''}
    </label>
  )

  if (field.type === 'select') {
    return (
      <div className="ach-form-row">
        {label}
        <select
          className="input"
          value={value ?? field.default ?? ''}
          onChange={(e) => onChange(e.target.value)}
        >
          {(field.options || []).map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>
    )
  }
  if (field.type === 'language') {
    return (
      <div className="ach-form-row">
        {label}
        <select
          className="input"
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="">— выбери язык —</option>
          {meta.languages.map((lang) => (
            <option key={lang.id} value={lang.id}>
              {lang.name} ({lang.id})
            </option>
          ))}
        </select>
      </div>
    )
  }
  if (field.type === 'lesson') {
    return (
      <div className="ach-form-row">
        {label}
        <select
          className="input"
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="">— выбери урок —</option>
          {meta.lessons.map((lesson) => (
            <option key={lesson.id} value={lesson.id}>
              {lesson.language}: {lesson.title} (#{lesson.id})
            </option>
          ))}
        </select>
      </div>
    )
  }
  if (field.type === 'task') {
    return (
      <div className="ach-form-row">
        {label}
        <select
          className="input"
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="">— выбери задачу —</option>
          {meta.tasks.map((task) => (
            <option key={task.id} value={task.id}>
              #{task.id} · {task.title} ({task.lesson})
            </option>
          ))}
        </select>
      </div>
    )
  }

  return (
    <div className="ach-form-row">
      {label}
      <input
        className="input"
        type="number"
        min={field.min}
        max={field.max}
        value={value ?? field.default ?? ''}
        onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}
      />
    </div>
  )
}

/** Админский конструктор собственных достижений и условий их выдачи. */
export default function AdminAchievementsTab() {
  const [meta, setMeta] = useState<CustomAchievementsMeta | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState<FormState>(() => emptyForm(null))

  async function load() {
    setLoading(true)
    try {
      const data = await adminAchievements()
      setMeta(data)
      setForm((prev) => (prev.name === '' && prev.description === '' ? emptyForm(data) : prev))
      setError('')
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Не удалось загрузить достижения')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const condition = useMemo(
    () => meta?.condition_types.find((c) => c.type === form.condition_type),
    [meta, form.condition_type],
  )

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  function setExtra(name: string, value: any) {
    setForm((prev) => ({ ...prev, condition_extra: { ...prev.condition_extra, [name]: value } }))
  }

  function onConditionChange(type: string) {
    const next = meta?.condition_types.find((c) => c.type === type)
    setForm((prev) => ({
      ...prev,
      ...defaultsForCondition(next),
      mode: next?.suggest_missable ? 'missable' : 'normal',
    }))
  }

  function startEdit(item: CustomAchievement) {
    setEditingId(item.id)
    setForm(formFromItem(item))
    setMessage('')
    setError('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function cancelEdit() {
    setEditingId(null)
    setForm(emptyForm(meta))
    setMessage('')
    setError('')
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')
    try {
      const payload = {
        ...form,
        condition_target: TARGET_IGNORED.has(form.condition_type) ? 1 : Number(form.condition_target),
        stars: Number(form.stars),
      }
      const result = editingId
        ? await adminUpdateAchievement(editingId, payload)
        : await adminCreateAchievement(payload)
      const recomputed = result.recomputed
      setMessage(
        editingId
          ? `Достижение обновлено${recomputed ? ` · пересчитано учеников: ${recomputed.users}` : ''}`
          : `Достижение создано${recomputed ? ` · пересчитано учеников: ${recomputed.users}` : ''}`,
      )
      setEditingId(null)
      await load()
      setForm(emptyForm(meta))
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Не удалось сохранить достижение')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(item: CustomAchievement) {
    const ok = window.confirm(
      `Удалить достижение «${item.name}»? Оно станет неактивным; уже выданные значки и звёзды останутся у учеников.`,
    )
    if (!ok) return
    setError('')
    setMessage('')
    try {
      await adminDeleteAchievement(item.id)
      if (editingId === item.id) cancelEdit()
      setMessage(`Достижение «${item.name}» деактивировано`)
      await load()
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Не удалось удалить достижение')
    }
  }

  if (loading && !meta) {
    return <div style={{ padding: 20, textAlign: 'center' }}>Загрузка...</div>
  }

  if (!meta) {
    return <div style={{ color: '#ff9d9d' }}>{error || 'Не удалось загрузить конструктор'}</div>
  }

  const targetIgnored = TARGET_IGNORED.has(form.condition_type)

  return (
    <div className="ach-admin">
      <div className="ach-admin-head">
        <div>
          <h2 style={{ margin: '0 0 4px' }}>Свои достижения</h2>
          <div style={{ color: '#a9b1bb', fontSize: 13, lineHeight: 1.5 }}>
            Создавай собственные достижения и условия. Новые достижения сразу
            пересчитываются для всех учеников; уже выданные не отбираются.
          </div>
        </div>
      </div>

      {error && <div className="ach-admin-alert error">{error}</div>}
      {message && <div className="ach-admin-alert ok">{message}</div>}

      <div className="ach-admin-grid">
        <form className="card ach-form" onSubmit={handleSubmit}>
          <div className="ach-form-head">
            <h3 style={{ margin: 0 }}>
              {editingId ? `Редактирование #${editingId}` : 'Новое достижение'}
            </h3>
            {editingId && (
              <button type="button" className="btn" onClick={cancelEdit} style={{ backgroundColor: '#6c757d' }}>
                Отмена
              </button>
            )}
          </div>

          <div className="ach-form-preview">
            <AchievementBadge
              tier={form.tier}
              icon={form.icon}
              secret={form.is_secret}
              locked={form.is_secret}
              size="lg"
            />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 700 }}>{form.name || 'Название достижения'}</div>
              <div style={{ color: '#a9b1bb', fontSize: 12, marginTop: 3 }}>
                {ACHIEVEMENT_TIER_LABELS[form.tier]} · +{form.stars || 0} ★
                {form.mode === 'missable' ? ' · без права на ошибку' : ''}
                {form.is_secret ? ' · секретное' : ''}
              </div>
              <div style={{ color: '#c3cfdd', fontSize: 12, marginTop: 4 }}>
                {form.description || 'Описание появится здесь'}
              </div>
            </div>
          </div>

          <div className="ach-form-row">
            <label className="ach-form-label">Название *</label>
            <input
              className="input"
              value={form.name}
              maxLength={150}
              onChange={(e) => update('name', e.target.value)}
              placeholder="Например, «Первый шаг в Python»"
              required
            />
          </div>

          <div className="ach-form-row">
            <label className="ach-form-label">Описание</label>
            <textarea
              className="input"
              rows={2}
              value={form.description}
              onChange={(e) => update('description', e.target.value)}
              placeholder="Что нужно сделать, простыми словами"
            />
          </div>

          <div className="ach-form-row">
            <label className="ach-form-label">Намёк (для секретных)</label>
            <input
              className="input"
              value={form.hint}
              onChange={(e) => update('hint', e.target.value)}
              placeholder="Тёплый намёк вместо описания до получения"
            />
          </div>

          <div className="ach-form-cols">
            <div className="ach-form-row">
              <label className="ach-form-label">Тир</label>
              <select
                className="input"
                value={form.tier}
                onChange={(e) => update('tier', e.target.value as AchievementTier)}
              >
                {meta.tiers.map((tier) => (
                  <option key={tier.value} value={tier.value}>
                    {tier.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="ach-form-row">
              <label className="ach-form-label">Иконка</label>
              <select
                className="input"
                value={form.icon}
                onChange={(e) => update('icon', e.target.value)}
              >
                {meta.icons.map((icon) => (
                  <option key={icon} value={icon}>
                    {icon}
                  </option>
                ))}
              </select>
            </div>
            <div className="ach-form-row">
              <label className="ach-form-label">Звёзды</label>
              <input
                className="input"
                type="number"
                min={0}
                max={999}
                value={form.stars}
                onChange={(e) => update('stars', Number(e.target.value) || 0)}
              />
            </div>
          </div>

          <div className="ach-form-row">
            <label className="ach-form-label">Режим</label>
            <select
              className="input"
              value={form.mode}
              onChange={(e) => update('mode', e.target.value as FormState['mode'])}
            >
              {meta.modes.map((mode) => (
                <option key={mode.value} value={mode.value}>
                  {mode.label}
                </option>
              ))}
            </select>
          </div>

          <div className="ach-form-checks">
            <label className="ach-check">
              <input
                type="checkbox"
                checked={form.is_secret}
                onChange={(e) => update('is_secret', e.target.checked)}
              />
              Секретное (до получения скрыто за «?»)
            </label>
            <label className="ach-check">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => update('is_active', e.target.checked)}
              />
              Активно (выдаётся ученикам)
            </label>
          </div>

          <div className="ach-form-divider" />

          <div className="ach-form-row">
            <label className="ach-form-label">Условие выдачи *</label>
            <select
              className="input"
              value={form.condition_type}
              onChange={(e) => onConditionChange(e.target.value)}
            >
              {meta.condition_types.map((ct) => (
                <option key={ct.type} value={ct.type}>
                  {ct.label}
                </option>
              ))}
            </select>
            {condition && (
              <div className="ach-form-hint">
                {condition.description}
                {condition.suggest_missable
                  ? ' · рекомендуется режим «Испытание без права на ошибку»'
                  : ''}
              </div>
            )}
          </div>

          {!targetIgnored && (
            <div className="ach-form-row">
              <label className="ach-form-label">{condition?.target_label || 'Цель'}</label>
              <input
                className="input"
                type="number"
                min={1}
                value={form.condition_target}
                onChange={(e) => update('condition_target', Number(e.target.value) || 1)}
              />
            </div>
          )}

          {(condition?.extra_fields || []).map((field) => (
            <ExtraField
              key={field.name}
              field={field}
              meta={meta}
              value={form.condition_extra[field.name]}
              onChange={(value) => setExtra(field.name, value)}
            />
          ))}

          <div className="ach-form-actions">
            <button className="btn" type="submit" disabled={saving}>
              {saving
                ? 'Сохранение...'
                : editingId
                  ? 'Сохранить изменения'
                  : 'Создать достижение'}
            </button>
          </div>
        </form>

        <div className="ach-admin-list">
          <div className="ach-admin-list-head">
            <h3 style={{ margin: 0 }}>Созданные достижения ({meta.items.length})</h3>
          </div>
          {meta.items.length === 0 && (
            <div className="card" style={{ color: '#a9b1bb', fontSize: 13 }}>
              Пока нет своих достижений. Заполни форму слева — и первое появится здесь.
            </div>
          )}
          {meta.items.map((item) => (
            <div
              key={item.id}
              className={`card ach-admin-item${item.is_active ? '' : ' inactive'}${editingId === item.id ? ' editing' : ''}`}
            >
              <div className="ach-admin-item-top">
                <AchievementBadge
                  tier={item.tier}
                  icon={item.icon}
                  secret={item.is_secret}
                  locked={item.is_secret}
                  size="sm"
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    {item.name}
                    <span className="ach-admin-code">{item.code}</span>
                    {!item.is_active && <span className="ach-tag missed">неактивно</span>}
                    {item.is_secret && <span className="ach-tag">секрет</span>}
                    {item.mode === 'missable' && <span className="ach-tag trial">без права на ошибку</span>}
                  </div>
                  <div style={{ color: '#c3cfdd', fontSize: 12, marginTop: 3 }}>
                    {item.description || 'Без описания'}
                  </div>
                  <div style={{ color: '#a9b1bb', fontSize: 12, marginTop: 4 }}>
                    {ACHIEVEMENT_TIER_LABELS[item.tier]} · +{item.stars} ★ ·{' '}
                    {item.condition_summary || item.condition_type}
                  </div>
                  <div style={{ color: '#6f7b8a', fontSize: 12, marginTop: 2 }}>
                    Получили учеников: {item.earned_count}
                  </div>
                </div>
              </div>
              <div className="ach-admin-item-actions">
                <button
                  type="button"
                  className="btn"
                  onClick={() => startEdit(item)}
                  style={{ backgroundColor: '#007bff', color: '#fff', fontSize: 12, padding: '5px 10px' }}
                >
                  Изменить
                </button>
                {item.is_active && (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => handleDelete(item)}
                    style={{ backgroundColor: '#dc3545', fontSize: 12, padding: '5px 10px' }}
                  >
                    Удалить
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
