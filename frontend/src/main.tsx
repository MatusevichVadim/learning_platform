import React from 'react'
import ReactDOM from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import LanguageSelect from './pages/LanguageSelect'
import Lessons from './pages/Lessons'
import LessonDetail from './pages/LessonDetail'
import Login from './pages/Login'
import AdminDashboard from './pages/admin/AdminDashboard'
import UserSubmissions from './pages/admin/UserSubmissions'
import Profile from './pages/Profile'
import TeacherDashboard from './pages/TeacherDashboard'
import ProtectedRoute from './components/ProtectedRoute'
import RootRedirect from './components/RootRedirect'
import RootLayout from './components/RootLayout'
import UserProtectedRoute from './components/UserProtectedRoute'
import TeacherProtectedRoute from './components/TeacherProtectedRoute'

const router = createBrowserRouter([
  {
    element: <RootLayout />,
    children: [
      // Одна страница входа: `/` только редиректит, форма живёт на `/login`.
      { path: '/', element: <RootRedirect /> },
      {
        path: '/languages',
        element: (
          <UserProtectedRoute>
            <LanguageSelect />
          </UserProtectedRoute>
        )
      },
      {
        path: '/lessons/:language',
        element: (
          <UserProtectedRoute>
            <Lessons />
          </UserProtectedRoute>
        )
      },
      {
        path: '/lesson/:language/:lessonId',
        element: (
          <UserProtectedRoute>
            <LessonDetail />
          </UserProtectedRoute>
        )
      },
      {
        path: '/profile',
        element: (
          <UserProtectedRoute>
            <Profile />
          </UserProtectedRoute>
        )
      },
      { path: '/login', element: <Login /> },
      {
        path: '/admin',
        element: (
          <ProtectedRoute>
            <AdminDashboard />
          </ProtectedRoute>
        )
      },
      {
        path: '/admin/user/:userName/submissions',
        element: (
          <UserProtectedRoute>
            <UserSubmissions />
          </UserProtectedRoute>
        )
      },
      {
        path: '/teacher',
        element: (
          <TeacherProtectedRoute>
            <TeacherDashboard />
          </TeacherProtectedRoute>
        )
      },
    ],
  },
])

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>
)
