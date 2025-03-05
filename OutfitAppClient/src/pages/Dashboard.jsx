import {useNavigate} from "react-router-dom";

export default function Dashboard() {
    const navigate = useNavigate();

    return (
        <body>
            <header>
                <h1> Wardrobe Wizard </h1>
                <nav className="navbar navbar-expand-lg navbar-dark bg-dark" style={{display: 'inline-block',flexDirection:'row', width: '20%', height: '50%'}}>
                    <ul className="navbar-nav" style={{flexDirection:'row', flexWrap:'wrap'}}>
                        <li> <a href="">Profile</a> </li>
                        <li><a href="">Upload</a></li>
                        <li><a href="">Contact</a></li>
                        <li><a href="">Contact</a></li>
                    </ul>
                </nav>
            </header>
        </body>
    )
}