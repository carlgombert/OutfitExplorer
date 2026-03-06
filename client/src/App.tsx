import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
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

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/create-account" element={<CreateAccount />} />
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/profile" element={<EditProfile />} />
        <Route path="/closet" element={<Closet />} />
        <Route path="/outfits" element={<Outfits />} />
        <Route path="/calendar" element={<Calendar />} />
        <Route path="/alerts" element={<Alerts />} />
        <Route path="/feed" element={<Friends />} />
        <Route path="/friends" element={<FriendsList />} />
        <Route path="/add-friends" element={<AddFriends />} />
        <Route path="/messages" element={<Messages />} />
        <Route path="/user/:username" element={<UserDetail />} />
      </Route>
    </Routes>
  )
}
