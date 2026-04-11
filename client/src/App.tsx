import { Routes, Route, Navigate } from "react-router-dom";
import Layout from "./components/Layout";
import ProtectedRoute from "./components/ProtectedRoute";
import Home from "./pages/Home";
import Closet from "./pages/Closet";
import Outfits from "./pages/Outfits";
import Feed from "./pages/Feed";
import AddFriends from "./pages/AddFriends";
import EditProfile from "./pages/EditProfile";
import FriendsList from "./pages/FriendsList";
import UserDetail from "./pages/UserDetail";
import Messages from "./pages/Messages";
import Login from "./pages/Login";
import CreateAccount from "./pages/CreateAccount";
import Calendar from "./pages/Calendar";
import StoreDetail from "./pages/StoreDetail";
import Landing from "./pages/Landing";
import InviteFriend from "./pages/InviteFriend";
import Help from "./pages/Help";
import OutfitDetail from "./pages/OutfitDetail";
import ItemDetail from "./pages/ItemDetail";
import { inputZoomControl } from "./hooks/InputZoomControl";
import Notifications from "./pages/Notifications";
import PostDetail from "./pages/PostDetail";
import CommentDetail from "./pages/CommentDetail";
import StoreMap from "./pages/StoreMap";
import TripPlanner from "./pages/TripPlanner";
import TripPlannerCreate from "./pages/TripPlannerCreate";
import TripPlannerSaved from "./pages/TripPlannerSaved";
import TripPackingListDetail from "./pages/TripPackingListDetail";

export default function App() {
  inputZoomControl();
  return (
    <Routes>
      {/* Public routes */}
      <Route path="/home" element={<Home />} />
      <Route path="/demo" element={<Home isDemo />} />
      <Route path="/demo/home" element={<Home isDemo />} />
      <Route path="/login" element={<Login />} />
      <Route path="/demo/login" element={<Login isDemo />} />
      <Route path="/create-account" element={<CreateAccount />} />
      <Route path="/demo/create-account" element={<CreateAccount isDemo />} />
      <Route path="/invite/:username" element={<InviteFriend />} />

      {/* Protected routes — redirect to /login if not authenticated */}
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/" element={<Landing />} />
          <Route path="/edit_profile" element={<EditProfile />} />
          <Route path="/closet" element={<Closet />} />
          <Route path="/outfits" element={<Outfits />} />
          <Route path="/outfits/:id" element={<OutfitDetail />} />
          <Route path="/calendar" element={<Calendar />} />
          <Route path="/trip-planner" element={<TripPlanner />} />
          <Route path="/trip-planner/new" element={<TripPlannerCreate />} />
          <Route path="/trip-planner/saved" element={<TripPlannerSaved />} />
          <Route
            path="/trip-planner/list/:id"
            element={<TripPackingListDetail />}
          />
          <Route path="/post/:id" element={<PostDetail />} />
          <Route path="/comment/:id" element={<CommentDetail />} />
          <Route path="/item/:id" element={<ItemDetail />} />
          <Route path="/stores" element={<StoreMap />} />
          <Route path="/stores/:id" element={<StoreDetail />} />
          <Route path="/feed" element={<Feed />} />
          <Route path="/friends" element={<FriendsList />} />
          <Route path="/add-friends" element={<AddFriends />} />
          <Route path="/user/:username/friends" element={<FriendsList />} />
          <Route path="/messages" element={<Messages />} />
          <Route path="/help" element={<Help />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/stores" element={<StoreMap />} />
          <Route
            path="/alerts"
            element={<Navigate to="/notifications" replace />}
          />
          <Route path="/user/:username" element={<UserDetail />} />
        </Route>
      </Route>
    </Routes>
  );
}
