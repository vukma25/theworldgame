
import ReactDOM from 'react-dom/client';
import '../src/assets/styles/index.css';
import App from './App';
import 'moment/locale/vi';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router';
import Protected from './ProtectedRouter/Protected'
import { lazyPage } from './lib/lazyPage'
import NotFoundPage from './Pages/NotFound/NotFound'
import ErrorPage from './Pages/ErrorPage/ErrorPage'

// Mỗi trang là một file riêng, mở trang nào mới tải trang đó (khung chờ nằm ở AppContent).
// Trang công khai có tên "page-<đường dẫn>" để scripts/prerender.js tải sẵn đúng file.
const Home = lazyPage(() => import(/* webpackChunkName: "page-home" */ './Pages/Home/Home'));
const Games = lazyPage(() => import(/* webpackChunkName: "page-games" */ './Pages/Games/Games'));
const SearchPage = lazyPage(() => import('./Pages/SearchPage/SearchPage'));
const LeadBoard = lazyPage(() => import('./Pages/LeadBoard/LeadBoard'));
const Minesweeper = lazyPage(() => import(/* webpackChunkName: "page-minesweeper" */ './Pages/MinesweeperPage/Minesweeper'));
const Chess = lazyPage(() => import(/* webpackChunkName: "page-chess" */ './Pages/Chess/Chess'));
const Sudoku = lazyPage(() => import(/* webpackChunkName: "page-sudoku" */ './Pages/Sudoku/Sudoku'));
const Caro = lazyPage(() => import(/* webpackChunkName: "page-caro" */ './Pages/Caro/Caro'));
const FastFinger = lazyPage(() => import(/* webpackChunkName: "page-fastfinger" */ './Pages/FastFinger/FastFinger'));
const Memory = lazyPage(() => import(/* webpackChunkName: "page-memory" */ './Pages/Memory/Memory'));
const Wordle = lazyPage(() => import(/* webpackChunkName: "page-wordle" */ './Pages/Wordle/Wordle'));
const Snake = lazyPage(() => import(/* webpackChunkName: "page-snake" */ './Pages/Snake/Snake'));
const Chat = lazyPage(() => import('./Pages/Chat/Chat'));
const Profile = lazyPage(() => import('./Pages/Profile/Profile'));
const Notification = lazyPage(() => import('./Pages/Notification/Notification'));
const TankBattle = lazyPage(() => import(/* webpackChunkName: "page-tank-battle" */ './Pages/TankBattle'));
const AuthPage = lazyPage(() => import('./Pages/Auth/AuthPage'));
const Settings = lazyPage(() => import('./Pages/Settings/Settings'));
const Shop = lazyPage(() => import('./Pages/Shop/Shop'));
const Admin = lazyPage(() => import('./Pages/Admin/Admin'));
const AdminOverview = lazyPage(() => import('./Pages/Admin/Overview'));
const AdminArticles = lazyPage(() => import('./Pages/Admin/Articles'));
const AdminArticleEditor = lazyPage(() => import('./Pages/Admin/ArticleEditor'));
const News = lazyPage(() => import('./Pages/News/News'));
const Article = lazyPage(() => import('./Pages/News/Article'));
const AdminSite = lazyPage(() => import('./Pages/Admin/Site'));
const AdminUsers = lazyPage(() => import('./Pages/Admin/Users'));
const AdminUserDetail = lazyPage(() => import('./Pages/Admin/UserDetail'));
const AdminScores = lazyPage(() => import('./Pages/Admin/Scores'));
const AdminReports = lazyPage(() => import('./Pages/Admin/Reports'));
const AdminReportDetail = lazyPage(() => import('./Pages/Admin/ReportDetail'));
const AdminAudit = lazyPage(() => import('./Pages/Admin/Audit'));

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
        element: <News />
      },
      {
        path: "news/:slug",
        element: <Article />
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
        path: "shop",
        element: (
          <Protected>
            <Shop />
          </Protected>
        )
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
        element: <Admin />,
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
