import HomeNavBar from "../components/navbars/HomeNavBar.jsx";
import PhotoGrid from "../components/Grids/PhotoGrid.jsx";

export default function homePage() {
    const items = [<img src="../../public/default_avatar.png"/>, <img src="../../public/default_avatar.png"/>, <img src="../../public/default_avatar.png"/>]

    return (
        <div>

            <div className="flex w-full flex-col">
                <HomeNavBar/>
                <PhotoGrid items={items}/>
            </div>

        </div>
    );

}