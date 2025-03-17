import CreateAccountList from "../components/lists/CreateAccountList.jsx";
import LoginList from "../components/lists/LoginList.jsx";
import LoginNavBar from "../components/navbars/LoginNavBar.jsx";

export default function LoginPage() {
    return (
        <div className= "bg-base-100">
            <LoginNavBar/>
            <div style={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                height: '100vh',
            }}>
                <LoginList/>
            </div>
        </div>
    );

}