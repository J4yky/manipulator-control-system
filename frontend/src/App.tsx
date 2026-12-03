import { DashboardPage } from "../src/pages/DashboardPage";
import { CameraProvider } from "./features/camera/CameraProvider";

function App() {
  return (
    <CameraProvider>
      <DashboardPage />;
    </CameraProvider>
  );
}

export default App;
