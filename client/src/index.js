
import { Suspense, lazy } from 'react';
import ReactDOM from 'react-dom/client';
import '../src/assets/styles/index.css';
import App from './App';
import 'moment/locale/vi';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router';
import Home from './Pages/Home/Home'
import Games from './Pages/Games/Games'
import SearchPage from './Pages/SearchPage/SearchPage';
import LeadBoard from './Pages/LeadBoard/LeadBoard'
import Minesweeper from './Pages/MinesweeperPage/Minesweeper';
import Chess from './Pages/Chess/Chess'
import Sudoku from './Pages/Sudoku/Sudoku'
import Caro from './Pages/Caro/Caro'
import FastFinger from './Pages/FastFinger/FastFinger'
import Memory from './Pages/Memory/Memory';
import Wordle from './Pages/Wordle/Wordle'
import Snake from './Pages/Snake/Snake'
import Chat from "./Pages/Chat/Chat"
import Profile from "./Pages/Profile/Profile"
import Notification from './Pages/Notification/Notification';
import Protected from './ProtectedRouter/Protected'
import NotFoundPage from './Pages/NotFound/NotFound'
import ErrorPage from './Pages/ErrorPage/ErrorPage'
import TankBattle from './Pages/TankBattle';
import AuthPage from './Pages/Auth/AuthPage';
import Settings from './Pages/Settings/Settings';

// Người chơi không cần tới nên chỉ tải khi mở
const Admin = lazy(() => import('./Pages/Admin/Admin'));
const AdminOverview = lazy(() => import('./Pages/Admin/Overview'));
const AdminArticles = lazy(() => import('./Pages/Admin/Articles'));
const AdminArticleEditor = lazy(() => import('./Pages/Admin/ArticleEditor'));
const News = lazy(() => import('./Pages/News/News'));
const Article = lazy(() => import('./Pages/News/Article'));
const AdminSite = lazy(() => import('./Pages/Admin/Site'));
const AdminUsers = lazy(() => import('./Pages/Admin/Users'));
const AdminUserDetail = lazy(() => import('./Pages/Admin/UserDetail'));
const AdminScores = lazy(() => import('./Pages/Admin/Scores'));
const AdminReports = lazy(() => import('./Pages/Admin/Reports'));
const AdminReportDetail = lazy(() => import('./Pages/Admin/ReportDetail'));
const AdminAudit = lazy(() => import('./Pages/Admin/Audit'));

const router = createBrowserRouter([
  {
    path: "/",
    element: <App />,
    errorElement: <ErrorPage />,
    children: [
      {
        index: true,
        element: <Home />
      },
      {
        path: "games",
        element: <Games />,
      },
      {
        path: "leaderboard",
        element: (
          <Protected>
            <LeadBoard />
          </Protected>
        )
      },
      {
        path: "minesweeper",
        element: <Minesweeper />
      },
      {
        path: "chess",
        element: <Chess />
      },
      {
        path: "sudoku",
        element: <Sudoku />
      },
      {
        path: "caro",
        element: <Caro />
      },
      {
        path: "fastfinger",
        element: <FastFinger />
      },
      {
        path: "memory",
        element: <Memory />
      },
      {
        path: "wordle",
        element: <Wordle />
      },
      {
        path: "snake",
        element: <Snake />
      },
      {
        path: "news",
        element: <Suspense fallback={null}><News /></Suspense>
      },
      {
        path: "news/:slug",
        element: <Suspense fallback={null}><Article /></Suspense>
      },
      {
        path: "search",
        element: <SearchPage />
      },
      {
        path: "login",
        element: <AuthPage />
      },
      {
        path: "auth/callback",
        element: <AuthPage />
      },
      {
        path: "register",
        element: <AuthPage />
      },
      {
        path: "forgot-password",
        element: <AuthPage />
      },
      {
        path: "settings",
        element: (
          <Protected>
            <Settings />
          </Protected>
        )
      },
      {
        path: "tank-battle",
        element: <TankBattle />
      },
      {
        path: "chat",
        element: (
          <Protected>
            <Chat />
          </Protected>
        )
      },
      {
        path: "notification",
        element: (
          <Protected>
            <Notification />
          </Protected>
        )
      },
      {
        path: "profile/:id?",
        element: (
          <Protected>
            <Profile />
          </Protected>
        )
      },
      {
        path: "admin",
        element: <Suspense fallback={null}><Admin /></Suspense>,
        children: [
          { index: true, element: <Navigate to="/admin/overview" replace /> },
          { path: "overview", element: <AdminOverview /> },
          { path: "site", element: <AdminSite /> },
          { path: "articles", element: <AdminArticles /> },
          { path: "articles/:id", element: <AdminArticleEditor /> },
          { path: "users", element: <AdminUsers /> },
          { path: "users/:id", element: <AdminUserDetail /> },
          { path: "users/:id/scores", element: <AdminScores /> },
          { path: "reports", element: <AdminReports /> },
          { path: "reports/:id", element: <AdminReportDetail /> },
          { path: "audit", element: <AdminAudit /> },
        ]
      },
      {
        path: "*",
        element: <NotFoundPage />
      },
    ]
  }
])

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <RouterProvider router={router} />
);
