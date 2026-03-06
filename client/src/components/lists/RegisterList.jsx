import EmailInput from '../input/text_input/EmailInput.jsx';
import PasswordInput from "../input/text_input/PasswordInput.jsx";
import UsernameInput from "../input/text_input/UsernameInput.jsx";
import {Navigate, useNavigate} from "react-router-dom";
import React from "react";

export default function RegisterList() {

    const navigate = useNavigate();

    const navLogin = () => {
        navigate("/login");
    }

    return (
        <div>
            <ul className="list bg-base-100 rounded-box shadow-lg">

                <li className="p-4 pb-4 text-3xl tracking-wide">New Here?</li>

                <li className="p-4 pb-2 text-xs opacity-60 tracking-wide">Create Account</li>

                <li className="list-row">
                    <UsernameInput/>
                </li>

                <li className="list-row">
                    <EmailInput/>
                </li>

                <li className="list-row">
                    <PasswordInput/>
                </li>
                <li>
                    <div style={{
                        display: 'flex',
                        justifyContent: 'center',
                        alignItems: 'center',
                    }}>
                        <button className="btn bg-base-100 m-3"> Create Account</button>
                        <button className="btn bg-base-100 m-3" onClick={navLogin}> Login</button>
                    </div>
                </li>
            </ul>
        </div>

    );

}
