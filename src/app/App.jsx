import { useEffect, useMemo } from "react";
import { initializeFirebase, FirebaseProvider } from "@/firebase";
import { bindAnalyticsApp } from "@/util/analytics";
import { ToastProvider } from "@/hooks/ToastProvider";
import { Toaster } from "@/ui/toaster";
import { SwUpdateToast } from "@/ui/swUpdateToast";
import { ErrorBoundary } from "@/ui/errorBoundary";
import { ProviderStack } from "@/contexts/ProviderStack";
import EsteCosmosWindow from "@/EsteCosmos/esteCosmos";

function App() {
  const sdk = useMemo(() => initializeFirebase(), []);

  useEffect(() => {
    bindAnalyticsApp(sdk.firebaseApp);
  }, [sdk.firebaseApp]);

  return (
    <ErrorBoundary title="APPLICATION ERROR">
      <ToastProvider>
        <FirebaseProvider {...sdk}>
          <ProviderStack>
            <EsteCosmosWindow />
          </ProviderStack>
          <Toaster />
          <SwUpdateToast />
        </FirebaseProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}

export default App;
