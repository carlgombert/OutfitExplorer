import GithubButton from "../input/buttons/GithubButton.jsx";

export default function LoginNavBar() {
    return (
        <div className="navbar bg-base-100 shadow-xl">
            <div className="flex-1">
                <h1 className="text-2xl m-1"> Wardrobe Wizard</h1>
            </div>
            <GithubButton background={"base-100"}/>
        </div>

    );

}