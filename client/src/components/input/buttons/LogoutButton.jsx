import LogoutSVG from "../../svg/LogoutSVG.jsx";

export default function LogoutButton({background, logoutFunc}) {
    const classname = `btn btn-ghost shadow-none bg-${background}`;

    return (
        <button className={classname} onClick={logoutFunc}>
            <LogoutSVG/>
            logout
        </button>
);

}
