import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import Home from './pages/Home'
import Closet from './pages/Closet'
import Outfits from './pages/Outfits'
import Friends from './pages/Friends'
import AddFriends from './pages/AddFriends'
import EditProfile from './pages/EditProfile'
import Alerts from './pages/Alerts'
import FriendsList from './pages/FriendsList'
import UserDetail from './pages/UserDetail'
import Messages from './pages/Messages'
import Login from './pages/Login'
import CreateAccount from './pages/CreateAccount'
import Calendar from './pages/Calendar'
import Landing from './pages/Landing'
import { inputZoomControl } from './hooks/InputZoomControl';

export default function App() {
  inputZoomControl();
  return (
    <Routes>
      {/* Public routes */}
      <Route path="/home" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/create-account" element={<CreateAccount />} />

      {/* Protected routes — redirect to /login if not authenticated */}
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/" element={<Landing />} />
          <Route path="/edit_profile" element={<EditProfile />} />
          <Route path="/closet" element={<Closet />} />
          <Route path="/outfits" element={<Outfits />} />
          <Route path="/calendar" element={<Calendar />} />
          <Route path="/alerts" element={<Alerts />} />
          <Route path="/feed" element={<Friends />} />
          <Route path="/friends" element={<FriendsList />} />
          <Route path="/add-friends" element={<AddFriends />} />
          <Route path="/user/:username/friends" element={<FriendsList />} />
          <Route path="/messages" element={<Messages />} />
          <Route path="/user/:username" element={<UserDetail />} />
        </Route>
      </Route>
    </Routes>
  )
}
