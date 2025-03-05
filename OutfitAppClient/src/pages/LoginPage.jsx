import Button from "../components/Button.jsx";
import { useNavigate } from "react-router-dom";

export default function LoginPage() {
    const navigate = useNavigate();

    const handleLoginClick = () => {
        alert("Log In button pressed!");
        navigate("/dashboard");
    };

    const handleSignUpClick = () => {
        console.log("Sign Up button pressed!");
    };

    return (

        <div style={{justifyContent: "flex-start"}}>
            <h1> Wardrobe Wizard </h1>
            <div style={{padding: "5px"}}>
                <input type="text" placeholder="username" style={{height: "2.5vh"}}/>
            </div>
            <div style={{padding: "5px"}}>
                <input type="password" placeholder="password" style={{height: "2.5vh"}}/>
            </div>
            <div style={{padding: "5px"}}>
                <Button label="log in" onClick={handleLoginClick}/>
            </div>
            <div style={{padding: "5px"}}>
                <Button label="sign up" onClick={handleSignUpClick}/>
            </div>

        </div>
    )
}