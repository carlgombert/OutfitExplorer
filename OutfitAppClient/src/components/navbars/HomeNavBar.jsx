import GithubButton from "../input/buttons/GithubButton.jsx";
import MenuDropDown from "../input/buttons/dropdowns/MenuDropDown.jsx";
import AccountDropDown from "../input/buttons/dropdowns/AccountDropDown.jsx";
import Avatar from "../displays/Avatar.jsx";

export default function HomeNavBar({logoutFunc}) {
    return (
        <div className="navbar bg-base-200 shadow-lg">
            <MenuDropDown/>
            <div className="divider lg:divider-horizontal"></div>
            <div className="flex-1">
                <h1 className="text-2xl"> Wardrobe Wizard</h1>
            </div>
            <div className="flex-4">
                <GithubButton background={"base-200"}/>
            </div>
            <AccountDropDown logoutFunc ={logoutFunc}/>
            <Avatar/>
        </div>


    );

}