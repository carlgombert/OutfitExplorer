import GithubSVG from "../../svg/GithubSVG.jsx";

export default function GithubButton({background}) {
    const classname = `btn shadow-none bg-${background}`;

    const handleClick = () => {
        window.open('https://github.com/carlgombert/WardrobeOrganizer', '_blank');
    };

    return (
        <button className= {classname} onClick={handleClick}>
            <GithubSVG/>
        </button>
    );

}
