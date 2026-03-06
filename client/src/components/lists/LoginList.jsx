import LoginPasswordInput from "../input/text_input/LoginPasswordInput.jsx";
import LoginUsernameInput from "../input/text_input/LoginUsernameInput.jsx";
import React, {useEffect, useState} from 'react'
import {useNavigate} from "react-router-dom";

export default function LoginList({loginFunc}) {
    const [username, setUsername] = useState({
        username: '',
    });
    const [password, setPassword] = useState({
        password: '',
    });

    const login = () => {
        console.log('Username:', username);
        console.log('Password:', password);
        loginFunc(username, password);
    }

    const navigate = useNavigate();

    const navRegister = () => {
        navigate("/register");
    }

    return (
        <div>
            <ul className="list bg-base-100 rounded-box shadow-lg">

                <li className="p-4 pb-4 text-3xl tracking-wide">Welcome Back!</li>

                <li className="p-4 pb-2 text-xs opacity-60 tracking-wide">Login</li>

                <li className="list-row">
                    <LoginUsernameInput setUsername={setUsername}/>
                </li>

                <li className="list-row">
                    <LoginPasswordInput setPassword={setPassword}/>
                </li>
                <li>
                    <div style={{
                        display: 'flex',
                        justifyContent: 'center',
                        alignItems: 'center',
                    }}>
                        <button className="btn bg-base-100 btn-wide m-3" onClick={login}> Login</button>
                    </div>
                </li>

                <li className="p-4 pb-2 text-xs opacity-60 tracking-wide">Don't have an account? Sign-up</li>
            </ul>
        </div>
    );

}
