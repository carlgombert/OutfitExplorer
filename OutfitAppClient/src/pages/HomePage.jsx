import HomeNavBar from "../components/navbars/HomeNavBar.jsx";
import PhotoGrid from "../components/Grids/PhotoGrid.jsx";

export default function homePage() {
    const items = [<img src="../../public/test_item1.png"/>, <img src="../../public/test_item2.png"/>, <img src="../../public/test_item3.png"/>,<img src="../../public/test_item1.png"/>, <img src="../../public/test_item2.png"/>, <img src="../../public/test_item3.png"/>,<img src="../../public/test_item1.png"/>, <img src="../../public/test_item2.png"/>, <img src="../../public/test_item3.png"/>,<img src="../../public/test_item1.png"/>, <img src="../../public/test_item2.png"/>, <img src="../../public/test_item3.png"/>,<img src="../../public/test_item1.png"/>, <img src="../../public/test_item2.png"/>, <img src="../../public/test_item3.png"/>,<img src="../../public/test_item1.png"/>, <img src="../../public/test_item2.png"/>, <img src="../../public/test_item3.png"/>,<img src="../../public/test_item1.png"/>, <img src="../../public/test_item2.png"/>, <img src="../../public/test_item3.png"/>,<img src="../../public/test_item1.png"/>, <img src="../../public/test_item2.png"/>, <img src="../../public/test_item3.png"/>,<img src="../../public/test_item1.png"/>, <img src="../../public/test_item2.png"/>, <img src="../../public/test_item3.png"/>,<img src="../../public/test_item1.png"/>, <img src="../../public/test_item2.png"/>, <img src="../../public/test_item3.png"/>,<img src="../../public/test_item1.png"/>, <img src="../../public/test_item2.png"/>, <img src="../../public/test_item3.png"/>,<img src="../../public/test_item1.png"/>, <img src="../../public/test_item2.png"/>, <img src="../../public/test_item3.png"/>,<img src="../../public/test_item1.png"/>, <img src="../../public/test_item2.png"/>, <img src="../../public/test_item3.png"/>,<img src="../../public/test_item1.png"/>, <img src="../../public/test_item2.png"/>, <img src="../../public/test_item3.png"/>,<img src="../../public/test_item1.png"/>, <img src="../../public/test_item2.png"/>, <img src="../../public/test_item3.png"/>,<img src="../../public/test_item1.png"/>, <img src="../../public/test_item2.png"/>, <img src="../../public/test_item3.png"/>,<img src="../../public/test_item1.png"/>, <img src="../../public/test_item2.png"/>, <img src="../../public/test_item3.png"/>,<img src="../../public/test_item1.png"/>, <img src="../../public/test_item2.png"/>, <img src="../../public/test_item3.png"/>,<img src="../../public/test_item1.png"/>, <img src="../../public/test_item2.png"/>, <img src="../../public/test_item3.png"/>]

    return (
        <div>

            <div className="flex w-full flex-col">
                <HomeNavBar/>
                <PhotoGrid items={items}/>
            </div>

        </div>
    );

}