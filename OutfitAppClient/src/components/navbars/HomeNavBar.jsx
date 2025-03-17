export default function HomeNavBar() {
    return (
        <div className="navbar bg-base-200 shadow-sm">
            <div className="dropdown dropdown-hover">
                <div tabIndex={0} role="button" className="btn btn-square btn-ghost">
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
            <div className="divider lg:divider-horizontal"></div>
            <div className="flex-1">
                <h1 className="text-2xl"> Wardrobe Wizard</h1>
            </div>
            <div className="dropdown dropdown-end">
                <div tabIndex={0} role="button" className="btn btn-square btn-ghost">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"
                         className="inline-block h-5 w-5 stroke-current">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                              d="M5 12h.01M12 12h.01M19 12h.01M6 12a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0z"></path>
                    </svg>
                </div>
                <ul tabIndex={0} className="dropdown-content menu bg-base-200 rounded-box z-1 w-52 p-2 shadow-xl">
                    <li><a>Settings</a></li>
                    <li><a>Log Out</a></li>
                </ul>
            </div>
            <div className="avatar">
                <div className="ring-primary ring-offset-base-100 w-12 rounded-full ring ring-offset-2">
                    <img src="../../public/default_avatar.png"/>
                </div>
            </div>
        </div>


    );

}