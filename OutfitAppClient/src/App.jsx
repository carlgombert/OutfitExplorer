import React, {useEffect, useState} from 'react'
import {BrowserRouter, BrowserRouter as Router, Route, Routes} from 'react-router-dom'
import HomePage from "./pages/HomePage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import RegisterPage from "./pages/RegisterPage.jsx";

function App() {
    const [users, setUsers] = useState([])

    /*useEffect(() => {
        fetchUsers()
    }, [])

    const fetchUsers = async () => {
        try{
            const response = await fetch('http://127.0.0.1:8000/api/users/login/pedro_h/password123/')
            const data = await response.json()
            console.log(data)
        } catch (err) {
            console.log(err)
        }
    }*/

    return (
        <Router>
            <Routes>
                <Route path="/" element={<HomePage/>}></Route>
                <Route path="/login" element={<LoginPage/>}>< /Route>
                <Route path="/register" element={<RegisterPage/>}>< /Route>
                <Route path="/home" element={<HomePage/>}>< /Route>
            </Routes>
        </Router>

    );
}

export default App
