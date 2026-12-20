import { useMemo } from "react";
import { initializeFirebase, FirebaseProvider } from "@/firebase";
import { ToastProvider } from "@/hooks/ToastProvider";
import { Toaster } from "@/ui/toaster";
import { ErrorBoundary } from "@/ui/errorBoundary";
import { ProviderStack } from "@/contexts/ProviderStack";
import EsteCosmosWindow from "@/EsteCosmos/esteCosmos";

function App() {
  const sdk = useMemo(() => initializeFirebase(), []);

  return (
    <ErrorBoundary title="APPLICATION ERROR">
      <ToastProvider>
        <FirebaseProvider {...sdk}>
          <ProviderStack>
            <EsteCosmosWindow />
          </ProviderStack>
          <Toaster />
        </FirebaseProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}

export default App;
