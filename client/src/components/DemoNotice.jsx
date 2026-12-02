// Affiché par défaut. Pour le masquer, mets VITE_DEMO_MODE=false dans client/.env
export default function DemoNotice() {
    if (import.meta.env.VITE_DEMO_MODE === 'false') return null;

    return (
        <p className="notice demo">
            <strong>Version de démonstration.</strong> Les horaires de rendez-vous sont fictifs et aucune demande n’est transmise
            aux établissements ni aux médecins. Pour un vrai rendez-vous, contactez directement la structure.
        </p>
    );
}