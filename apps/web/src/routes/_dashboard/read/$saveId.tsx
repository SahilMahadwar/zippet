import { ReaderView } from "@/components/library/reader-view";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { useSaveMutations } from "@/hooks/use-save-mutations";
import { useTagMutations } from "@/hooks/use-tag-mutations";
import { orpc, queryClient } from "@/utils/orpc";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowLeft, FileQuestion } from "lucide-react";
import { useEffect } from "react";

export const Route = createFileRoute("/_dashboard/read/$saveId")({
  component: ReaderPage,
});

const NO_FILTER = {};

function ReaderPage() {
  const { saveId } = Route.useParams();

  const save = useQuery(orpc.save.get.queryOptions({ input: { id: saveId } }));
  const mutations = useSaveMutations(NO_FILTER);
  const tagMutations = useTagMutations(NO_FILTER);

  const markOpened = useMutation(
    orpc.save.markOpened.mutationOptions({
      // The counts do not move, and the list already holds this row — a refetch
      // here would re-request every loaded page to record a read.
      onSuccess: () =>
        queryClient.invalidateQueries({
          queryKey: orpc.save.get.key({ input: { id: saveId } }),
          refetchType: "none",
        }),
    }),
  );

  const { mutate: recordOpen } = markOpened;
  useEffect(() => {
    recordOpen({ id: saveId });
  }, [saveId, recordOpen]);

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-2xl px-6">
        <div className="pt-6">
          <Button variant="ghost" size="sm" asChild>
            <Link to="/">
              <ArrowLeft data-icon="inline-start" />
              Back to library
            </Link>
          </Button>
        </div>

        {save.isPending ? (
          <div className="flex flex-col gap-4 py-8">
            <Skeleton className="h-9 w-3/4" />
            {Array.from({ length: 8 }, (_, index) => (
              <Skeleton key={index} className="h-4 w-full" />
            ))}
          </div>
        ) : save.data ? (
          <ReaderView
            save={save.data}
            mutations={mutations}
            tagMutations={tagMutations}
          />
        ) : (
          <Empty className="my-8 border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <FileQuestion />
              </EmptyMedia>
              <EmptyTitle>That save isn't here</EmptyTitle>
              <EmptyDescription>
                It may have been deleted, or it belongs to another account.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button variant="outline" asChild>
                <Link to="/">Back to library</Link>
              </Button>
            </EmptyContent>
          </Empty>
        )}
      </div>
    </div>
  );
}
