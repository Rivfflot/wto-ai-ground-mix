  function onOpenVehicleMix(_obj) {
    matchingApiFunc("wto_mod.ai_vehicle_mix.open", Callback(function(response) {
      let url = response?.url
      if (response?.ok && type(url) == "string" && url.startswith("http://127.0.0.1:")) {
        defer(function() {
          if (use_embedded_browser())
            open_browser_modal(url)
          else if (shell_launch(url) > 0)
            addPopup(loc("wto/vehicleMix/title"), loc("wto/vehicleMix/openFailed"))
        })
      }
      else
        addPopup(loc("wto/vehicleMix/title"), loc("wto/vehicleMix/openFailed"))
    }, this), { language = getLanguageName() })
  }

  function setGameModesTimer() {
