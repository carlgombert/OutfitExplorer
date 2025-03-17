import EmailInput from '../input/text_input/EmailInput.jsx';
import PasswordInput from "../input/text_input/PasswordInput.jsx";
import UsernameInput from "../input/text_input/UsernameInput.jsx";

export default function LoginList() {
    return (
        <div>
            <ul className="list bg-base-100 rounded-box shadow-md">

                <li className="p-4 pb-2 text-xs opacity-60 tracking-wide">Login</li>

                <li className="list-row">
                    <UsernameInput/>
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
                        <button className="btn bg-base-100 m-3"> Login</button>
                    </div>
                </li>
            </ul>
        </div>
    );

}
