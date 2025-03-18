import SettingsSVG from "../../svg/SettingsSVG.jsx";

export default function SettingsButton({background}) {
    const classname = `btn btn-ghost shadow-none bg-${background}`;

    return (
        <button className={classname}>
            <SettingsSVG/>
            settings
        </button>
    );

}
