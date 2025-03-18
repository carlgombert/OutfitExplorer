import React, {useState, useEffect} from 'react'
import {BrowserRouter as Router, Route, Routes, Navigate} from 'react-router-dom'
import Cookies from "js-cookie";

import HomePage from "./pages/HomePage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import RegisterPage from "./pages/RegisterPage.jsx";

function App() {
    const [user, setUser] = useState(null);
    const [strin, setStrin] = useState("");
    const [loggedIn, setLoggedIn] = useState(false);

    useEffect(() => {
        if(!loggedIn){
            console.log("attempting to login");
            login(Cookies.get("username"), Cookies.get("password"));
            console.log(Cookies.get("username"));
            console.log(Cookies.get("password"));
        }
    })

    const login = async (username, password) => {
        try{
            const payload = "http://127.0.0.1:8000/api/users/login/"+ username + "/" + password
            const response = await fetch(payload);
            const data = await response.json()
            setUser(data);
            console.log(user)
            setStrin(`email: ${data.email}`);
            setLoggedIn(true);
            console.log(strin)
            Cookies.set("username", user.username);
            Cookies.set("password", user.password);
        } catch (e) {
            setLoggedIn(false);
            console.log(e)
        }
    }

    const logout = () => {
        console.log("logged out");
        setLoggedIn(false);
        Cookies.remove("username");
        Cookies.remove("password");
    }

    return (
        <div>
            <Router>
                <Routes>
                    <Route
                        path="/"
                        element={
                            loggedIn ? (
                                <Navigate to="/home" replace />
                            ) : (
                                <LoginPage loginFunc={login} />
                            )
                        }
                    />
                    <Route
                        path="/login"
                        element={
                            loggedIn ? (
                                <Navigate to="/home" replace />
                            ) : (
                                <LoginPage loginFunc={login} />
                            )
                        }
                    />
                    <Route
                        path="/register"
                        element={
                            loggedIn ? (
                                <Navigate to="/home" replace />
                            ) : (
                                <RegisterPage />
                            )
                        }
                        />
                    <Route
                        path="/home"
                        element={
                            loggedIn ? (
                                <HomePage logoutFunc={logout}/>
                            ) : (
                                <Navigate to="/login" replace />
                            )
                        }
                    />
                </Routes>
            </Router>
            <p>{loggedIn.toString()}</p>
        </div>


    );
}

export default App
