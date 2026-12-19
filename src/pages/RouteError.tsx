import { useEffect } from "react";
import { isRouteErrorResponse, useNavigate, useRouteError } from "react-router";
import { CircleAlert, RefreshCw, SearchX } from "lucide-react";
import { AuthCard } from "../components/AuthCard";
import { Button } from "../components/Button";

const EMAIL = "feedback@anotado.digital";

// After a deploy the old page asks for code files that no longer exist: a reload gets the new ones.
const CHUNK_ERROR = /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i;

function isChunkLoadError(error: unknown) {
    if (!(error instanceof Error)) return false;
    return error.name === "ChunkLoadError" || CHUNK_ERROR.test(error.message);
}

// Root errorElement and the /error route (loaders redirect there when a fetch fails).
// Shows only friendly text: error details may hold internal info, so they go to the console only.
export default function RouteErrorPage() {
    const error = useRouteError();
    const navigate = useNavigate();

    const notFound = isRouteErrorResponse(error) && error.status === 404;
    const outdated = !notFound && isChunkLoadError(error);
    const title = notFound ? "Página não encontrada" : outdated ? "O Anotado foi atualizado" : "Algo deu errado";

    useEffect(() => {
        const previousTitle = document.title;
        document.title = `${title} · Anotado`;
        return () => {
            document.title = previousTitle;
        };
    }, [title]);

    useEffect(() => {
        if (error) console.error(error);
    }, [error]);

    if (notFound) return (
        <AuthCard
            icon={<SearchX size={22} />}
            title={title}
            description="O endereço pode estar errado ou a página mudou de lugar."
        >
            <Button variant="primary" type="button" onClick={() => navigate("/")}>Ir para o início</Button>
        </AuthCard>
    );

    if (outdated) return (
        <AuthCard
            icon={<RefreshCw size={22} />}
            title={title}
            description="Recarregue a página para usar a versão nova."
        >
            <Button variant="primary" type="button" onClick={() => window.location.reload()}>Recarregar</Button>
        </AuthCard>
    );

    return (
        <AuthCard
            icon={<CircleAlert size={22} />}
            title={title}
            description={<>
                Tente de novo. Se continuar, fale com a gente em{" "}
                <a
                    href={`mailto:${EMAIL}`}
                    className="text-brand underline break-words rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                    {EMAIL}
                </a>.
            </>}
        >
            <div className="flex flex-col gap-3">
                <Button variant="primary" type="button" onClick={() => window.location.reload()}>Tentar novamente</Button>
                <Button variant="outline" type="button" onClick={() => navigate("/")}>Ir para o início</Button>
            </div>
        </AuthCard>
    );
}
