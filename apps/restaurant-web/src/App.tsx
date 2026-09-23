import {
  RouterProvider,
} from "react-router-dom";

import {
  restaurantRouter,
} from "./app/router";

export default function App() {
  return (
    <RouterProvider
      router={
        restaurantRouter
      }
    />
  );
}