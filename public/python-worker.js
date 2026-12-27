/*
 * Exécute les programmes Python dans un fil séparé (Web Worker) :
 * une boucle infinie ne bloque plus la page et peut être arrêtée.
 *
 * Un élève peut coller un programme écrit par quelqu'un d'autre. Ce programme ne doit atteindre ni son compte,
 * ni les fichiers du site gardés sur l'appareil :
 * - le réseau est limité à Pyodide par l'en-tête envoyé avec ce fichier (next.config.ts, même adresse et même version) ;
 * - ce que le site partage entre ses pages est retiré ci-dessous, avant de démarrer Python.
 */
const PYODIDE_URL = "https://cdn.jsdelivr.net/pyodide/v0.26.2/full/";

function remove(target, names) {
  for (let object = target; object && object !== Object.prototype; object = Object.getPrototypeOf(object)) {
    for (const name of names) delete object[name];
  }
}
remove(self, ["caches", "indexedDB", "BroadcastChannel", "Worker", "SharedWorker"]);
remove(self.navigator, ["storage", "locks", "serviceWorker"]);
if (self.caches || self.indexedDB) throw new Error("Le bac à sable n'est pas isolé.");

const RUNNER = String.raw`
import sys, io, ast, time, math

def __ats_execute_code(user_code):
    stdout_buf = io.StringIO()
    stderr_buf = io.StringIO()
    old_stdout, old_stderr = sys.stdout, sys.stderr
    sys.stdout, sys.stderr = stdout_buf, stderr_buf
    
    env = {"math": math}
    auto_logs = []
    has_error = False
    t0 = time.perf_counter()
    
    try:
        tree = ast.parse(user_code)
        
        # Si la dernière instruction est une expression seule (style Jupyter), on l'isole pour l'afficher
        last_expr = None
        if tree.body and isinstance(tree.body[-1], ast.Expr):
            last_node = tree.body.pop()
            exec(compile(tree, filename="<ats_sandbox>", mode="exec"), env)
            val = eval(compile(ast.Expression(last_node.value), filename="<ats_sandbox>", mode="eval"), env)
            if val is not None:
                auto_logs.append(f"Out: {repr(val)}")
        else:
            exec(compile(tree, filename="<ats_sandbox>", mode="exec"), env)
            
        printed = stdout_buf.getvalue()
        
        # SI AUCUN PRINT N'A ÉTÉ FAIT : on inspecte les variables et on auto-teste les fonctions !
        if not printed.strip() and not auto_logs:
            user_vars = {
                k: v for k, v in env.items()
                if not k.startswith("_") and k not in ("math",) and not callable(v) and not isinstance(v, type(sys))
            }
            user_funcs = [
                (k, v) for k, v in env.items()
                if not k.startswith("_") and callable(v) and hasattr(v, "__code__")
            ]
            
            # 1. Affichage des variables globales créées par le script
            if user_vars:
                auto_logs.append("Variables du programme :")
                for k, v in user_vars.items():
                    auto_logs.append(f"  • {k} = {repr(v)}")
                    
            # 2. Banc d'essai automatique pour les fonctions du programme ATS
            if user_funcs:
                auto_logs.append("Essai automatique des fonctions :")
                for fname, fn in user_funcs:
                    arg_names = fn.__code__.co_varnames[:fn.__code__.co_argcount]
                    
                    # Jeux de tests intelligents selon le nom/signature de la fonction ATS
                    test_executed = False
                    try:
                        # Cas 1 : Recherche dichotomique / élément dans un tableau (tab, x)
                        if len(arg_names) == 2 and any(w in arg_names[0].lower() for w in ("tab", "t", "l", "liste")):
                            sample_tab = [2, 5, 8, 12, 16, 23, 38]
                            sample_x = 16
                            res = fn(sample_tab, sample_x)
                            auto_logs.append(f"  >>> {fname}({sample_tab}, {sample_x})  ⟶  {repr(res)}")
                            test_executed = True
                            
                        # Cas 2 : Fonction prenant un tableau 1D ou une matrice 2D (1 seul argument)
                        elif len(arg_names) == 1 and any(w in arg_names[0].lower() for w in ("tab", "t", "l", "liste", "mat", "m", "img")):
                            if any(w in fname.lower() or w in arg_names[0].lower() for w in ("mat", "2d", "img", "ligne", "col")):
                                sample_mat = [[1, 2, 3], [4, 5, 6], [7, 8, 9]]
                                res = fn(sample_mat)
                                auto_logs.append(f"  >>> {fname}({sample_mat})  ⟶  {repr(res)}")
                            else:
                                sample_tab = [14, 3, 27, 8, 19, 5]
                                sample_copy = list(sample_tab)
                                res = fn(sample_copy)
                                # Si c'est un tri en place (qui retourne None mais modifie la liste)
                                if res is None and sample_copy != sample_tab:
                                    auto_logs.append(f"  >>> tab = {sample_tab} ; {fname}(tab)  ⟶  tab = {repr(sample_copy)}")
                                else:
                                    auto_logs.append(f"  >>> {fname}({sample_tab})  ⟶  {repr(res)}")
                            test_executed = True

                        # Cas 3 : Méthodes numériques d'analyse (Intégration, Dichotomie, Newton, Euler)
                        elif "f" in arg_names:
                            f_test = lambda x: x**2 - 2  # Racine sqrt(2) ≈ 1.4142
                            df_test = lambda x: 2*x
                            if len(arg_names) == 3 and ("a" in arg_names or "x0" in arg_names):
                                res = fn(f_test, 0.0, 2.0)
                                auto_logs.append(f"  >>> {fname}(lambda x: x² - 2, 0.0, 2.0)  ⟶  {repr(res)}")
                                test_executed = True
                            elif len(arg_names) == 4 and "df" in arg_names:
                                res = fn(f_test, df_test, 1.5, 1e-6)
                                auto_logs.append(f"  >>> {fname}(f, df, x0=1.5, eps=1e-6) [pour x²-2=0]  ⟶  {repr(res)}")
                                test_executed = True
                            elif len(arg_names) == 4 and arg_names[3].lower() in ("eps", "epsilon", "tol", "precision", "e"):
                                res = fn(f_test, 0.0, 2.0, 1e-6)
                                auto_logs.append(f"  >>> {fname}(lambda x: x² - 2, a=0, b=2, {arg_names[3]}=1e-6)  ⟶  {repr(res)}")
                                test_executed = True
                            elif len(arg_names) == 4:
                                res = fn(f_test, 0.0, 2.0, 100)
                                auto_logs.append(f"  >>> {fname}(lambda x: x² - 2, a=0, b=2, n=100)  ⟶  {repr(res)}")
                                test_executed = True
                                
                        # Cas 4 : Fonction mathématique / entière classique à 1 argument (n, x)
                        elif len(arg_names) == 1:
                            res = fn(5)
                            auto_logs.append(f"  >>> {fname}(5)  ⟶  {repr(res)}")
                            test_executed = True
                    except Exception:
                        pass
                        
                    if not test_executed:
                        sig = ", ".join(arg_names)
                        auto_logs.append(f"  {fname}({sig}) est prête. Ajoute print({fname}(...)) pour l'essayer avec tes valeurs.")
                        
    except Exception as e:
        has_error = True
        import traceback
        tb_lines = traceback.format_exception(type(e), e, e.__traceback__)
        # On filtre les lignes internes du wrapper pour ne montrer que l'erreur du script étudiant
        clean_tb = [line for line in tb_lines if "<ats_sandbox>" in line or line == tb_lines[-1]]
        stderr_buf.write("".join(clean_tb if clean_tb else tb_lines[-2:]))
    finally:
        sys.stdout, sys.stderr = old_stdout, old_stderr
        
    # Figures matplotlib ouvertes par le programme, renvoyées en images PNG
    figures = []
    if not has_error and "matplotlib.pyplot" in sys.modules:
        import base64
        plt = sys.modules["matplotlib.pyplot"]
        for num in plt.get_fignums():
            buf = io.BytesIO()
            plt.figure(num).savefig(buf, format="png", dpi=110, bbox_inches="tight")
            figures.append(base64.b64encode(buf.getvalue()).decode())
        plt.close("all")

    dt_ms = (time.perf_counter() - t0) * 1000.0
    final_out = stdout_buf.getvalue()
    if auto_logs:
        final_out = (final_out + "\n" if final_out else "") + "\n".join(auto_logs)
    err_out = stderr_buf.getvalue()
    
    return {
        "output": (err_out if has_error else final_out).strip(),
        "hasError": has_error,
        "figures": figures,
        "timeMs": round(dt_ms, 2)
    }
`;

let ready = null;

function load() {
  if (!ready) {
    ready = (async () => {
      importScripts(`${PYODIDE_URL}pyodide.js`);
      const pyodide = await loadPyodide({ indexURL: PYODIDE_URL });
      pyodide.runPython(RUNNER);
      return pyodide;
    })();
  }
  return ready;
}

self.onmessage = async (event) => {
  const { code } = event.data;
  try {
    const pyodide = await load();
    if (/^\s*(import|from)\s+(numpy|matplotlib|scipy)/m.test(code)) {
      self.postMessage({ type: "status", text: "Chargement des bibliothèques…" });
      await pyodide.loadPackagesFromImports(code);
      if (code.includes("matplotlib")) {
        pyodide.runPython('import matplotlib; matplotlib.use("AGG")');
      }
    }
    self.postMessage({ type: "status", text: "Exécution…" });
    const run = pyodide.globals.get("__ats_execute_code");
    const proxy = run(code);
    const result = proxy.toJs({ dict_converter: Object.fromEntries });
    proxy.destroy();
    self.postMessage({ type: "result", ...result });
  } catch (error) {
    self.postMessage({
      type: "result",
      hasError: true,
      timeMs: 0,
      figures: [],
      output: `Python n'a pas pu démarrer. Vérifie ta connexion, puis réessaie.\n${error}`,
    });
  }
};
