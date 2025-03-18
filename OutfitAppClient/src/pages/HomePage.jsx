import HomeNavBar from "../components/navbars/HomeNavBar.jsx";
import PhotoGrid from "../components/Grids/PhotoGrid.jsx";
import HomeDock from "../components/navbars/HomeDock.jsx";

export default function homePage({logoutFunc}) {
    const items = [<img src="../../public/test_item1.png"/>, <img src="../../public/test_item2.png"/>, <img src="../../public/test_item3.png"/>]

    return (
        <div>

            <div className="flex w-full flex-col">
                <HomeNavBar logoutFunc={logoutFunc}/>
                <PhotoGrid items={items}/>
                <HomeDock/>
            </div>

        </div>
    );

}