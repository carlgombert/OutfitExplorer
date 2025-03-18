import RegisterList from "../components/lists/RegisterList.jsx";
import LoginList from "../components/lists/LoginList.jsx";
import LoginNavBar from "../components/navbars/LoginNavBar.jsx";

export default function LoginPage({loginFunc}) {
    return (
        <div className= "bg-base-100">
            <LoginNavBar/>
            <div style={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                height: '100vh',
            }}>
                <LoginList loginFunc={loginFunc}/>
            </div>
        </div>
    );

}