export default function MenuDropDown() {
    return (
        <div className="dropdown dropdown-hover">
            <div tabIndex={0} role="button" className="btn btn-square btn-ghost m-1">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"
                     className="inline-block h-5 w-5 stroke-current">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                          d="M4 6h16M4 12h16M4 18h16"></path>
                </svg>
            </div>
            <ul tabIndex={0} className="dropdown-content menu bg-base-200 rounded-box z-1 w-52 p-2 shadow-xl">
                <li><a>Create Outfits</a></li>
                <li><a>View Outfits</a></li>
                <li><a>Delete Items</a></li>
            </ul>
        </div>
    );

}
