import { Outlet } from 'react-router-dom'
import AchievementNotifier from './AchievementNotifier'

/** Общий каркас: страницы плюс фоновые уведомления о достижениях. */
export default function RootLayout() {
  return (
    <>
      <Outlet />
      <AchievementNotifier />
    </>
  )
}
