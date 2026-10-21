import { orpc, queryClient } from "@/utils/orpc";
import { useMutation, useQuery } from "@tanstack/react-query";
import type { ForYouToday } from "server";
import { toast } from "sonner";

// The viewer's own midnight, not UTC. Sent as an offset rather than a date so a
// wrong clock cannot ask for someone else's day.
function tzOffsetMinutes() {
  return -new Date().getTimezoneOffset();
}

export function forYouKey() {
  return orpc.forYou.today.key();
}

export function useForYou() {
  const input = { tzOffsetMinutes: tzOffsetMinutes() };
  const today = useQuery(orpc.forYou.today.queryOptions({ input }));

  const dismiss = useMutation(
    orpc.forYou.dismiss.mutationOptions({
      onMutate: ({ saveId }) => {
        // A dismissal changes nothing about the save itself, so the library
        // caches are deliberately left alone.
        queryClient.setQueriesData<ForYouToday>(
          { queryKey: forYouKey() },
          (page) =>
            page
              ? { ...page, picks: page.picks.filter((p) => p.id !== saveId) }
              : page,
        );
      },
      onError: (error) => {
        toast.error(error.message);
        queryClient.invalidateQueries({ queryKey: forYouKey() });
      },
    }),
  );

  return {
    picks: today.data?.picks ?? [],
    hasCandidates: today.data?.hasCandidates ?? false,
    isPending: today.isPending,
    dismiss: (saveId: string) => dismiss.mutate({ saveId }),
  };
}
