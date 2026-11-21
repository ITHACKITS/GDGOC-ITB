"use client";

import React, { useState } from "react";
import { deleteAllV2Data } from "./v2-runtime";

export function DeleteMyDataButton() {
  const [cleared, setCleared] = useState(false);

  return (
    <button
      type="button"
      className="btn btn--quiet"
      onClick={() => {
        deleteAllV2Data();
        setCleared(true);
      }}
      data-testid="about-delete-my-data"
    >
      {cleared ? "Delete my data" : "Delete my data"}
    </button>
  );
}
