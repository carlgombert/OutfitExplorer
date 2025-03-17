import LoginPage from "../../pages/LoginPage.jsx";
import UploadPage from "../../pages/PopupPages/UploadPage.jsx";

export default function UploadModal() {
    const containerStyle = {
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        textAlign: 'center',
        borderStyle: 'outset',
    };

    const buttonStyle = {
        alignSelf: 'stretch',
        width: '100%',
        height: '100%',
    };

    return (
        <div style={containerStyle} className="container">
            <button className="btn text-6xl" onClick={() => document.getElementById('UploadModal').showModal()} style={buttonStyle}> +
            </button>
            <dialog id="UploadModal" className="modal">
                <div className="modal-box">
                    <form method="dialog">
                        <button className="btn btn-sm btn-circle btn-ghost absolute right-2 top-2">✕</button>
                    </form>
                    <h3 className="font-bold text-lg">Upload Photos</h3>
                    <UploadPage/>
                </div>
            </dialog>
        </div>
    );

}
