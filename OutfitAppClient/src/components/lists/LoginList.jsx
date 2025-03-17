import LoginPasswordInput from "../input/text_input/LoginPasswordInput.jsx";
import LoginUsernameInput from "../input/text_input/LoginUsernameInput.jsx";

export default function LoginList() {
    return (
        <div>
            <ul className="list bg-base-100 rounded-box shadow-lg">

                <li className="p-4 pb-4 text-3xl tracking-wide">Welcome Back!</li>

                <li className="p-4 pb-2 text-xs opacity-60 tracking-wide">Login</li>

                <li className="list-row">
                    <LoginUsernameInput/>
                </li>

                <li className="list-row">
                    <LoginPasswordInput/>
                </li>
                <li>
                    <div style={{
                        display: 'flex',
                        justifyContent: 'center',
                        alignItems: 'center',
                    }}>
                        <button className="btn bg-base-100 m-3"> Login</button>
                        <button className="btn bg-base-100 m-3"> Create Account</button>
                    </div>
                </li>
            </ul>
        </div>
    );

}
