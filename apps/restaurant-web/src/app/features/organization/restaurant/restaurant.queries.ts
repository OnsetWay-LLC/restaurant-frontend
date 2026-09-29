import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  getRestaurantProfile,
  updateRestaurantProfile,
} from "./restaurant.api";

import type {
  UpdateRestaurantRequestDto,
} from "./restaurant.types";

export const restaurantKeys = {
  profile: ["organization", "restaurant"] as const,
};

export function useRestaurantProfile(enabled = true) {
  return useQuery({
    queryKey: restaurantKeys.profile,
    queryFn: getRestaurantProfile,
    enabled,
  });
}

export function useUpdateRestaurantProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: UpdateRestaurantRequestDto) => updateRestaurantProfile(body),
    onSuccess: (profile) => {
      queryClient.setQueryData(restaurantKeys.profile, profile);
    },
  });
}
