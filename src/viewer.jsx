import React from "react";
import {createRoot} from "react-dom/client";
import {Viewer} from "./display";
const snapshot=JSON.parse(document.getElementById("bloom-snapshot").textContent);
createRoot(document.getElementById("app")).render(<Viewer snapshot={snapshot}/>);
