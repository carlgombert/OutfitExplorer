import HomePage from "./pages/HomePage.jsx";
import CreateAccountList from "./components/lists/CreateAccountList.jsx";

function App() {
    return (
        <div>
            <HomePage/>
            <div style={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                height: '100vh'
            }}>
                <CreateAccountList/>
            </div>
        </div>

    );
}

export default App
