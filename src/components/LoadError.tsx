import { Button } from "./Button";
import { CardSkeleton } from "./CardSkeleton";

type LoadErrorProps = {
    title: string // "Não foi possível carregar suas despesas"
    retrying: boolean
    onRetry: () => void
}

// A failed load must never look like an empty month: the user could think the data is gone.
export function LoadError(props: LoadErrorProps) {
    return (
        <CardSkeleton>
            <div className="flex flex-col gap-4 justify-center items-center py-12">
                <span className="text-lg font-[600] text-center">{props.title}</span>
                <span className="text-sm text-center text-neutral-600">Seus dados estão salvos. Verifique sua conexão e tente de novo.</span>
                <div className="w-max">
                    <Button variant="secondary" onClick={props.onRetry} disabled={props.retrying}>
                        {props.retrying ? "Carregando..." : "Tentar novamente"}
                    </Button>
                </div>
            </div>
        </CardSkeleton>
    );
}
