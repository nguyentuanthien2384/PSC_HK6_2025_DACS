import React from "react";
import { useEffect, useState } from "react";
import { getAllCodeService } from "../../services/userService";

const useFetchAllcode = (type) => {
    const [data, setdata] = useState([]);
    useEffect(() => {
        let active = true;
        // Lookup lists (categories, sizes, genders…) fall back to an empty list when the request fails.
        getAllCodeService(type).then(arrData => {
            if (active && arrData && arrData.errCode === 0) setdata(arrData.data);
        }).catch(() => {});
        return () => { active = false; };
    }, []);
    return { data };
};
export { useFetchAllcode };
