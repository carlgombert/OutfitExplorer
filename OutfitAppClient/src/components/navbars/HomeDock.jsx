import HomeSVG from "../svg/HomeSVG.jsx";
import LibrarySVG from "../svg/LibrarySVG.jsx";
import ShirtSVG from "../svg/ShirtSVG.jsx";

export default function HomeDock() {
    return (
        <div className="dock bg-base-200">

            <button>
                <LibrarySVG/>
                <span className="dock-label">Closet</span>
            </button>

            <button className="dock-active">
                <HomeSVG/>
                <span className="dock-label">Home</span>
            </button>

            <button>
                <ShirtSVG/>
                <span className="dock-label">Build</span>
            </button>
        </div>


    );

}
