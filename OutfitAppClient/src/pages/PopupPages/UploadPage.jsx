export default function UploadPage() {
    /*<div style={{
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                }}>
                    <button className="btn">Upload</button>
                </div>*/
    return (
        <div>
            <fieldset className="fieldset">
                <legend className="fieldset-legend">Pick a file</legend>
                <input type="file" className="file-input"/>
                <label className="fieldset-label">Max size 2MB</label>
                <div style={{
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                }}>
                    <progress className="progress w-56"></progress>
                </div>
            </fieldset>
        </div>
    );

}
