import LogoutSVG from "../../svg/LogoutSVG.jsx";

export default function LogoutButton({background}) {
    const classname = `btn btn-ghost shadow-none bg-${background}`;

    return (
        <button className={classname}>
            <LogoutSVG/>
            logout
        </button>
);

}
