import { useCallback, useEffect, useRef, useState } from 'react'
import axios from 'axios'
import { authHeaders } from '../../../api'
import type { Task } from './types'

type Options = {
  tasks: Task[]
  setTasks: React.Dispatch<React.SetStateAction<Task[]>>
  lessonId: number | null
  /** Вызывается, если сервер не принял порядок: перечитать список. */
  onReorderError: () => void
}

const FLUSH_DELAY_MS = 400

/**
 * Порядок заданий внутри урока: drag & drop и один отложенный запрос вместо
 * запроса на каждый свап. Пока порядок не сохранён, он живёт в ref.
 */
export function useTaskOrder({ tasks, setTasks, lessonId, onReorderError }: Options) {
  const [dragId, setDragId] = useState<number | null>(null)
  const [dragOverId, setDragOverId] = useState<number | null>(null)
  const [dropSide, setDropSide] = useState<'before' | 'after' | null>(null)

  const reorderTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingOrderRef = useRef<Task[] | null>(null)

  function postOrder(order: Task[]) {
    return axios.post(
      '/api/admin/tasks/reorder',
      order.map((t) => ({ id: t.id, order_index: t.order_index })),
      { headers: authHeaders() }
    )
  }

  async function flushReorder() {
    const pending = pendingOrderRef.current
    reorderTimerRef.current = null
    if (!pending) return
    pendingOrderRef.current = null
    try {
      await postOrder(pending)
    } catch (error) {
      console.error('Failed to persist task order:', error)
      alert('Ошибка при сохранении порядка заданий')
      onReorderError()
    }
  }

  /** Сохранить несохранённый порядок перед любым чтением с сервера. */
  async function flushPendingOrder() {
    if (pendingOrderRef.current) await flushReorder()
  }

  // Уходя со страницы, отправляем последний порядок (fire-and-forget).
  useEffect(() => {
    return () => {
      if (reorderTimerRef.current) {
        clearTimeout(reorderTimerRef.current)
        reorderTimerRef.current = null
      }
      const pending = pendingOrderRef.current
      pendingOrderRef.current = null
      if (pending) postOrder(pending).catch(() => {})
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function scheduleFlush() {
    if (reorderTimerRef.current) clearTimeout(reorderTimerRef.current)
    reorderTimerRef.current = setTimeout(flushReorder, FLUSH_DELAY_MS)
  }

  function applyReorder(order: Task[]) {
    setTasks(order)
    pendingOrderRef.current = order
    scheduleFlush()
  }

  function findCardAt(clientX: number, clientY: number): number | null {
    let bestId: number | null = null
    let bestDist = Infinity
    let bestContains = false
    document.querySelectorAll('[data-task-id]').forEach((el) => {
      const id = Number((el as HTMLElement).dataset.taskId)
      const r = el.getBoundingClientRect()
      const insideX = clientX >= r.left && clientX <= r.right
      const insideY = clientY >= r.top && clientY <= r.bottom
      const contains = insideX && insideY
      const dx = insideX ? 0 : clientX < r.left ? r.left - clientX : clientX - r.right
      const dy = insideY ? 0 : clientY < r.top ? r.top - clientY : clientY - r.bottom
      const dist = Math.hypot(dx, dy)
      if (contains && !bestContains) {
        bestContains = true
        bestDist = dist
        bestId = id
      } else if (contains && bestContains && dist < bestDist) {
        bestDist = dist
        bestId = id
      } else if (!contains && !bestContains && dist < bestDist) {
        bestDist = dist
        bestId = id
      }
    })
    return bestId
  }

  const lessonTasks = useCallback(() => {
    return tasks
      .filter((t) => t.lesson_id === lessonId)
      .sort((a, b) => (a.order_index || 0) - (b.order_index || 0))
  }, [tasks, lessonId])

  function onContainerDragOver(e: React.DragEvent) {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    if (dragId == null) return
    const id = findCardAt(e.clientX, e.clientY)
    if (id == null) {
      if (dragOverId !== null) setDragOverId(null)
      if (dropSide !== null) setDropSide(null)
      return
    }
    const el = document.querySelector(`[data-task-id="${id}"]`) as HTMLElement | null
    let side: 'before' | 'after' = 'before'
    if (el) {
      const r = el.getBoundingClientRect()
      side = e.clientY < (r.top + r.bottom) / 2 ? 'before' : 'after'
    }
    if (dragOverId !== id || dropSide !== side) {
      setDragOverId(id)
      setDropSide(side)
    }
  }

  function onContainerDragLeave(e: React.DragEvent) {
    if (e.currentTarget.contains(e.relatedTarget as Node)) return
    setDragOverId(null)
    setDropSide(null)
  }

  function onContainerDrop(e: React.DragEvent) {
    e.preventDefault()
    const sourceId = dragId
    setDragId(null)
    setDragOverId(null)
    setDropSide(null)
    if (sourceId == null) return
    const targetId = findCardAt(e.clientX, e.clientY)
    if (targetId == null) return
    if (!lessonId) return

    const list = lessonTasks()
    const fromIdx = list.findIndex((t) => t.id === sourceId)
    const toIdx = list.findIndex((t) => t.id === targetId)
    if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return

    const el = document.querySelector(`[data-task-id="${targetId}"]`) as HTMLElement | null
    let side = dropSide
    if (!side && el) {
      const r = el.getBoundingClientRect()
      side = e.clientY < (r.top + r.bottom) / 2 ? 'before' : 'after'
    }
    const insertAt = side === 'before' ? toIdx : toIdx + 1
    if (insertAt === fromIdx || insertAt === fromIdx + 1) return

    const next = list.slice()
    const [moved] = next.splice(fromIdx, 1)
    next.splice(insertAt, 0, moved)
    next.forEach((t, i) => (t.order_index = i + 1))
    applyReorder(next)
  }

  function onContainerDragEnd() {
    setDragId(null)
    setDragOverId(null)
    setDropSide(null)
  }

  /** Отступ карточки, чтобы зелёная «палочка» вставки не оставляла зазор. */
  function stickMargin(idx: number): number {
    if (dragOverId == null || dropSide == null) return 4
    const list = lessonTasks()
    const overIdx = list.findIndex((t) => t.id === dragOverId)
    if (overIdx < 0) return 4
    const stick = 3
    if (idx === overIdx && dropSide === 'after') return 4 - stick
    if (idx === overIdx + 1 && dropSide === 'before') return 4 - stick
    return 4
  }

  function startDrag(e: React.DragEvent, taskId: number) {
    setDragId(taskId)
    e.dataTransfer.effectAllowed = 'move'
    try {
      e.dataTransfer.setData('text/plain', String(taskId))
    } catch {
      // Safari иногда запрещает setData во время dragstart
    }
  }

  return {
    flushPendingOrder,
    dragId,
    dragOverId,
    dropSide,
    stickMargin,
    startDrag,
    onContainerDragOver,
    onContainerDragLeave,
    onContainerDrop,
    onContainerDragEnd,
  }
}
