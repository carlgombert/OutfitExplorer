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

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/profile" element={<EditProfile />} />
        <Route path="/closet" element={<Closet />} />
        <Route path="/outfits" element={<Outfits />} />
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
