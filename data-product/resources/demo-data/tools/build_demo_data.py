#!/usr/bin/env python3
# build_demo_data.py: builds the ReferenceData demo data (CSV files and the REST load payload) from the content below.
# Content: ISO 3166-1 / 4217 / 639-1 subsets, customer code sets, the WHO ATC classification restricted to an illustrative set of products
# (5 levels down to their chemical substances; codes and names checked against the WHO ATC index, not the full index), EDQM-style dosage forms (illustrative list, not the licensed EDQM terms), translations FR/DE/ES/IT, source code mappings.
# Usage: python build_demo_data.py   (writes ../data-files/*.csv and "../API Import-curl/ReferenceData-demo-data.json")
import csv, json, os, datetime

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_CSV = os.path.join(HERE, "..", "data-files")
OUT_JSON = os.path.join(HERE, "..", "API Import-curl", "ReferenceData-demo-data.json")
SOON = (datetime.date.today() + datetime.timedelta(days=45)).isoformat()   # a code that expires within 90 days (dashboard)

LANGS = [("en", "English"), ("fr", "French"), ("de", "German"), ("es", "Spanish"), ("it", "Italian")]
COUNTRIES = [  # code, iso3, numeric, name, fr, de, es, it
 ("AT","AUT","040","Austria","Autriche","Österreich","Austria","Austria"), ("BE","BEL","056","Belgium","Belgique","Belgien","Bélgica","Belgio"),
 ("BG","BGR","100","Bulgaria","Bulgarie","Bulgarien","Bulgaria","Bulgaria"), ("CA","CAN","124","Canada","Canada","Kanada","Canadá","Canada"),
 ("CH","CHE","756","Switzerland","Suisse","Schweiz","Suiza","Svizzera"), ("CZ","CZE","203","Czechia","Tchéquie","Tschechien","Chequia","Cechia"),
 ("DE","DEU","276","Germany","Allemagne","Deutschland","Alemania","Germania"), ("DK","DNK","208","Denmark","Danemark","Dänemark","Dinamarca","Danimarca"),
 ("ES","ESP","724","Spain","Espagne","Spanien","España","Spagna"), ("FI","FIN","246","Finland","Finlande","Finnland","Finlandia","Finlandia"),
 ("FR","FRA","250","France","France","Frankreich","Francia","Francia"), ("GB","GBR","826","United Kingdom","Royaume-Uni","Vereinigtes Königreich","Reino Unido","Regno Unito"),
 ("GR","GRC","300","Greece","Grèce","Griechenland","Grecia","Grecia"), ("HU","HUN","348","Hungary","Hongrie","Ungarn","Hungría","Ungheria"),
 ("IE","IRL","372","Ireland","Irlande","Irland","Irlanda","Irlanda"), ("IT","ITA","380","Italy","Italie","Italien","Italia","Italia"),
 ("JP","JPN","392","Japan","Japon","Japan","Japón","Giappone"), ("LU","LUX","442","Luxembourg","Luxembourg","Luxemburg","Luxemburgo","Lussemburgo"),
 ("NL","NLD","528","Netherlands","Pays-Bas","Niederlande","Países Bajos","Paesi Bassi"), ("NO","NOR","578","Norway","Norvège","Norwegen","Noruega","Norvegia"),
 ("PL","POL","616","Poland","Pologne","Polen","Polonia","Polonia"), ("PT","PRT","620","Portugal","Portugal","Portugal","Portugal","Portogallo"),
 ("RO","ROU","642","Romania","Roumanie","Rumänien","Rumanía","Romania"), ("SE","SWE","752","Sweden","Suède","Schweden","Suecia","Svezia"),
 ("SI","SVN","705","Slovenia","Slovénie","Slowenien","Eslovenia","Slovenia"), ("SK","SVK","703","Slovakia","Slovaquie","Slowakei","Eslovaquia","Slovacchia"),
 ("US","USA","840","United States","États-Unis","Vereinigte Staaten","Estados Unidos","Stati Uniti"), ("AU","AUS","036","Australia","Australie","Australien","Australia","Australia"),
 ("BR","BRA","076","Brazil","Brésil","Brasilien","Brasil","Brasile"), ("CN","CHN","156","China","Chine","China","China","Cina"),
 ("IN","IND","356","India","Inde","Indien","India","India")]
CURRENCIES = [  # code, name, minor units, symbol (the app shows images://ReferenceDataIcons/<code>.svg as the currency icon)
 ("EUR","Euro",2,"€"),("USD","US Dollar",2,"$"),("GBP","Pound Sterling",2,"£"),("CHF","Swiss Franc",2,"CHF"),("CAD","Canadian Dollar",2,"C$"),
 ("JPY","Yen",0,"¥"),("SEK","Swedish Krona",2,"kr"),("DKK","Danish Krone",2,"kr"),("NOK","Norwegian Krone",2,"kr"),("PLN","Zloty",2,"zł"),
 ("CZK","Czech Koruna",2,"Kč"),("HUF","Forint",2,"Ft")]
SALES_CHANNELS = [("DIRECT","Direct sales"),("WHOLESALE","Wholesale"),("TENDER","Hospital tender"),("ECOMMERCE","E-commerce")]
SPECIALTIES = [  # code, name, fr, de, es, it
 ("GENERAL_PRACTICE","General practice","Médecine générale","Allgemeinmedizin","Medicina general","Medicina generale"),
 ("CARDIOLOGY","Cardiology","Cardiologie","Kardiologie","Cardiología","Cardiologia"),
 ("ONCOLOGY","Oncology","Oncologie","Onkologie","Oncología","Oncologia"),
 ("ENDOCRINOLOGY","Endocrinology","Endocrinologie","Endokrinologie","Endocrinología","Endocrinologia"),
 ("PEDIATRICS","Pediatrics","Pédiatrie","Pädiatrie","Pediatría","Pediatria"),
 ("PNEUMOLOGY","Pulmonology","Pneumologie","Pneumologie","Neumología","Pneumologia"),
 ("RHEUMATOLOGY","Rheumatology","Rhumatologie","Rheumatologie","Reumatología","Reumatologia"),
 ("NEUROLOGY","Neurology","Neurologie","Neurologie","Neurología","Neurologia"),
 ("INFECTIOUS_DISEASES","Infectious diseases","Maladies infectieuses","Infektiologie","Enfermedades infecciosas","Malattie infettive"),
 ("HOSPITAL_PHARMACY","Hospital pharmacy","Pharmacie hospitalière","Krankenhauspharmazie","Farmacia hospitalaria","Farmacia ospedaliera"),
 ("COMMUNITY_PHARMACY","Community pharmacy","Pharmacie d'officine","Offizinpharmazie","Farmacia comunitaria","Farmacia territoriale"),
 ("INTERNAL_MEDICINE","Internal medicine","Médecine interne","Innere Medizin","Medicina interna","Medicina interna")]
HCO_TYPES = [("HOSPITAL","Hospital"),("PHARMACY","Pharmacy"),("WHOLESALER","Wholesaler"),("CLINIC","Clinic"),("HOSPITAL_GROUP","Hospital group")]
CLASSIFICATION = [  # code, name, fr, de, es, it   (WHO ATC; level from the code length: 1, 3, 4, 5, 7)
 ("A","Alimentary tract and metabolism","Voies digestives et métabolisme","Alimentäres System und Stoffwechsel","Tracto alimentario y metabolismo","Apparato gastrointestinale e metabolismo"),
 ("A02","Drugs for acid related disorders","Médicaments pour les troubles de l'acidité","Mittel bei säurebedingten Erkrankungen","Agentes para alteraciones causadas por ácidos","Farmaci per i disturbi correlati all'acidità"),
 ("A02B","Drugs for peptic ulcer and gastro-oesophageal reflux disease (GORD)","Médicaments de l'ulcère et du reflux","Mittel bei Ulkus und Reflux","Agentes para la úlcera péptica y el reflujo","Farmaci per ulcera peptica e reflusso"),
 ("A10","Drugs used in diabetes","Médicaments du diabète","Antidiabetika","Fármacos usados en diabetes","Farmaci usati nel diabete"),
 ("A10B","Blood glucose lowering drugs, excl. insulins","Hypoglycémiants, insulines exclues","Antidiabetika, exkl. Insuline","Hipoglucemiantes, excl. insulinas","Ipoglicemizzanti, escluse le insuline"),
 ("C","Cardiovascular system","Système cardiovasculaire","Kardiovaskuläres System","Sistema cardiovascular","Sistema cardiovascolare"),
 ("C09","Agents acting on the renin-angiotensin system","Médicaments agissant sur le système rénine-angiotensine","Mittel mit Wirkung auf das Renin-Angiotensin-System","Agentes que actúan sobre el sistema renina-angiotensina","Sostanze ad azione sul sistema renina-angiotensina"),
 ("C09A","ACE inhibitors, plain","Inhibiteurs de l'enzyme de conversion","ACE-Hemmer, rein","Inhibidores de la ECA, monofármacos","ACE inibitori non associati"),
 ("C10","Lipid modifying agents","Hypolipémiants","Mittel, die den Lipidstoffwechsel beeinflussen","Agentes modificadores de los lípidos","Sostanze modificatrici dei lipidi"),
 ("C10A","Lipid modifying agents, plain","Hypolipémiants seuls","Lipidsenkende Mittel, rein","Agentes modificadores de los lípidos, monofármacos","Sostanze modificatrici dei lipidi, non associate"),
 ("J","Antiinfectives for systemic use","Anti-infectieux généraux à usage systémique","Antiinfektiva zur systemischen Anwendung","Antiinfecciosos para uso sistémico","Antimicrobici generali per uso sistemico"),
 ("J01","Antibacterials for systemic use","Antibactériens à usage systémique","Antibiotika zur systemischen Anwendung","Antibacterianos para uso sistémico","Antibatterici per uso sistemico"),
 ("J01C","Beta-lactam antibacterials, penicillins","Bêta-lactamines, pénicillines","Beta-Lactam-Antibiotika, Penicilline","Antibacterianos betalactámicos, penicilinas","Antibatterici beta-lattamici, penicilline"),
 ("M","Musculo-skeletal system","Muscle et squelette","Muskel- und Skelettsystem","Sistema musculoesquelético","Sistema muscolo-scheletrico"),
 ("M01","Antiinflammatory and antirheumatic products","Anti-inflammatoires et antirhumatismaux","Antiphlogistika und Antirheumatika","Productos antiinflamatorios y antirreumáticos","Farmaci antinfiammatori e antireumatici"),
 ("M01A","Antiinflammatory and antirheumatic products, non-steroids","Anti-inflammatoires non stéroïdiens","Nichtsteroidale Antiphlogistika","Antiinflamatorios no esteroideos","Farmaci antinfiammatori non steroidei"),
 ("N","Nervous system","Système nerveux","Nervensystem","Sistema nervioso","Sistema nervoso"),
 ("N02","Analgesics","Analgésiques","Analgetika","Analgésicos","Analgesici"),
 ("N02B","Other analgesics and antipyretics","Autres analgésiques et antipyrétiques","Andere Analgetika und Antipyretika","Otros analgésicos y antipiréticos","Altri analgesici ed antipiretici"),
 ("N02BE","Anilides","Anilides","Anilide","Anilidas","Anilidi"),
 ("R","Respiratory system","Système respiratoire","Respirationstrakt","Sistema respiratorio","Sistema respiratorio"),
 ("R03","Drugs for obstructive airway diseases","Médicaments pour les syndromes obstructifs des voies aériennes","Mittel bei obstruktiven Atemwegserkrankungen","Agentes contra padecimientos obstructivos de las vías respiratorias","Farmaci per disturbi ostruttivi delle vie respiratorie")]
ATC_ADDED = [  # 2026-11-30: WHO ATC levels 3 to 5 of the illustrative products (INNs); code, name, fr, de, es, it
 ("A02BC","Proton pump inhibitors","Inhibiteurs de la pompe à protons","Protonenpumpenhemmer","Inhibidores de la bomba de protones","Inibitori della pompa protonica"),
 ("A02BC01","omeprazole","oméprazole","Omeprazol","omeprazol","omeprazolo"),
 ("A02BC05","esomeprazole","ésoméprazole","Esomeprazol","esomeprazol","esomeprazolo"),
 ("A10BA","Biguanides","Biguanides","Biguanide","Biguanidas","Biguanidi"),
 ("A10BA02","metformin","metformine","Metformin","metformina","metformina"),
 ("C09AA","ACE inhibitors, plain","Inhibiteurs de l'enzyme de conversion non associés","ACE-Hemmer, rein","Inhibidores de la ECA, monofármacos","ACE inibitori non associati"),
 ("C09AA03","lisinopril","lisinopril","Lisinopril","lisinopril","lisinopril"),
 ("C09AA05","ramipril","ramipril","Ramipril","ramipril","ramipril"),
 ("C10AA","HMG CoA reductase inhibitors","Inhibiteurs de l'HMG CoA réductase","HMG-CoA-Reduktasehemmer","Inhibidores de la HMG CoA reductasa","Inibitori della HMG CoA reduttasi"),
 ("C10AA01","simvastatin","simvastatine","Simvastatin","simvastatina","simvastatina"),
 ("C10AA05","atorvastatin","atorvastatine","Atorvastatin","atorvastatina","atorvastatina"),
 ("J01CA","Penicillins with extended spectrum","Pénicillines à large spectre","Penicilline mit erweitertem Wirkungsspektrum","Penicilinas de amplio espectro","Penicilline ad ampio spettro"),
 ("J01CA04","amoxicillin","amoxicilline","Amoxicillin","amoxicilina","amoxicillina"),
 ("M01AE","Propionic acid derivatives","Dérivés de l'acide propionique","Propionsäure-Derivate","Derivados del ácido propiónico","Derivati dell'acido propionico"),
 ("M01AE01","ibuprofen","ibuprofène","Ibuprofen","ibuprofeno","ibuprofene"),
 ("N02BE01","paracetamol","paracétamol","Paracetamol","paracetamol","paracetamolo"),
 ("R03A","Adrenergics, inhalants","Adrénergiques pour inhalation","Inhalative Sympathomimetika","Adrenérgicos inhalatorios","Adrenergici per aerosol"),
 ("R03AC","Selective beta-2-adrenoreceptor agonists","Agonistes sélectifs bêta-2 adrénergiques","Selektive Beta2-Adrenozeptor-Agonisten","Agonistas selectivos de receptores beta-2 adrenérgicos","Agonisti selettivi dei recettori beta2-adrenergici"),
 ("R03AC02","salbutamol","salbutamol","Salbutamol","salbutamol","salbutamolo")]
CLASSIFICATION = sorted(CLASSIFICATION + ATC_ADDED)
CLASS_DESC = {  # one sentence per node (English description of the node)
 "A": "Anatomical main group of the drugs acting on the digestive tract and on metabolism (ATC level 1).",
 "A02": "Therapeutic subgroup of the drugs that treat disorders caused by gastric acid, such as ulcers and reflux.",
 "A02B": "Pharmacological subgroup of the drugs that heal peptic ulcers and relieve gastro-oesophageal reflux disease.",
 "A02BC": "Chemical subgroup of the proton pump inhibitors, which block gastric acid secretion in the stomach lining.",
 "A02BC01": "Omeprazole, the first proton pump inhibitor, used for reflux disease, peptic ulcers and Helicobacter pylori eradication.",
 "A02BC05": "Esomeprazole, the S-enantiomer of omeprazole, used for reflux disease and peptic ulcers.",
 "A10": "Therapeutic subgroup of the drugs used to treat diabetes mellitus, insulins and oral agents.",
 "A10B": "Pharmacological subgroup of the blood glucose lowering drugs other than insulins, mostly taken orally.",
 "A10BA": "Chemical subgroup of the biguanides, which lower the production of glucose by the liver.",
 "A10BA02": "Metformin, the first-line oral treatment of type 2 diabetes.",
 "C": "Anatomical main group of the drugs acting on the heart and the blood vessels (ATC level 1).",
 "C09": "Therapeutic subgroup of the drugs that act on the renin-angiotensin system to lower blood pressure.",
 "C09A": "Pharmacological subgroup of the angiotensin-converting enzyme (ACE) inhibitors given alone, not in combination.",
 "C09AA": "Chemical subgroup of the single-substance ACE inhibitors (the WHO repeats the level-3 name at this level).",
 "C09AA03": "Lisinopril, an ACE inhibitor used for hypertension and heart failure.",
 "C09AA05": "Ramipril, an ACE inhibitor used for hypertension, heart failure and cardiovascular prevention.",
 "C10": "Therapeutic subgroup of the drugs that modify the levels of lipids in the blood.",
 "C10A": "Pharmacological subgroup of the lipid modifying agents given alone, not in combination.",
 "C10AA": "Chemical subgroup of the statins, HMG CoA reductase inhibitors that lower LDL cholesterol.",
 "C10AA01": "Simvastatin, a statin used to lower LDL cholesterol and prevent cardiovascular events.",
 "C10AA05": "Atorvastatin, a statin used to lower LDL cholesterol and prevent cardiovascular events.",
 "J": "Anatomical main group of the anti-infective drugs used systemically (ATC level 1).",
 "J01": "Therapeutic subgroup of the antibacterial drugs for systemic use.",
 "J01C": "Pharmacological subgroup of the penicillins, the first beta-lactam antibacterials.",
 "J01CA": "Chemical subgroup of the extended-spectrum penicillins, also active against several Gram-negative bacteria.",
 "J01CA04": "Amoxicillin, an extended-spectrum penicillin used for respiratory, ear and urinary infections.",
 "M": "Anatomical main group of the drugs acting on muscles, joints and bones (ATC level 1).",
 "M01": "Therapeutic subgroup of the anti-inflammatory and antirheumatic products.",
 "M01A": "Pharmacological subgroup of the non-steroidal anti-inflammatory and antirheumatic products (NSAIDs).",
 "M01AE": "Chemical subgroup of the propionic acid derivatives, a family of NSAIDs.",
 "M01AE01": "Ibuprofen, an NSAID used for pain, fever and inflammation.",
 "N": "Anatomical main group of the drugs acting on the nervous system (ATC level 1).",
 "N02": "Therapeutic subgroup of the analgesics, the drugs that relieve pain.",
 "N02B": "Pharmacological subgroup of the analgesics and antipyretics other than opioids.",
 "N02BE": "Chemical subgroup of the anilides, analgesics and antipyretics such as paracetamol.",
 "N02BE01": "Paracetamol (acetaminophen in the US), an analgesic and antipyretic for mild to moderate pain and fever.",
 "R": "Anatomical main group of the drugs acting on the respiratory system (ATC level 1).",
 "R03": "Therapeutic subgroup of the drugs for obstructive airway diseases such as asthma and COPD.",
 "R03A": "Pharmacological subgroup of the inhaled adrenergic drugs that dilate the bronchi.",
 "R03AC": "Chemical subgroup of the inhaled selective beta-2-adrenoreceptor agonists.",
 "R03AC02": "Salbutamol (albuterol in the US), a short-acting beta-2 agonist that relieves bronchospasm."}
assert set(CLASS_DESC) == {c[0] for c in CLASSIFICATION}
PROPOSED_NODE = ("N02BX","Other analgesics, new subgroup (proposed)","Autres analgésiques, nouveau sous-groupe (proposé)","Andere Analgetika, neue Untergruppe (vorgeschlagen)","Otros analgésicos, nuevo subgrupo (propuesto)","Altri analgesici, nuovo sottogruppo (proposto)")
DOSAGE_FORMS = [  # code, name, fr, de, es, it
 ("TABLET","Tablet","Comprimé","Tablette","Comprimido","Compressa"), ("FILM_COATED_TABLET","Film-coated tablet","Comprimé pelliculé","Filmtablette","Comprimido recubierto con película","Compressa rivestita con film"),
 ("EFFERVESCENT_TABLET","Effervescent tablet","Comprimé effervescent","Brausetablette","Comprimido efervescente","Compressa effervescente"),
 ("CAPSULE_HARD","Capsule, hard","Gélule","Hartkapsel","Cápsula dura","Capsula rigida"), ("CAPSULE_SOFT","Capsule, soft","Capsule molle","Weichkapsel","Cápsula blanda","Capsula molle"),
 ("ORAL_SUSPENSION","Oral suspension","Suspension buvable","Suspension zum Einnehmen","Suspensión oral","Sospensione orale"),
 ("ORAL_SOLUTION","Oral solution","Solution buvable","Lösung zum Einnehmen","Solución oral","Soluzione orale"),
 ("SOLUTION_FOR_INJECTION","Solution for injection","Solution injectable","Injektionslösung","Solución inyectable","Soluzione iniettabile"),
 ("INHALATION_POWDER","Inhalation powder","Poudre pour inhalation","Pulver zur Inhalation","Polvo para inhalación","Polvere per inalazione"),
 ("CREAM","Cream","Crème","Creme","Crema","Crema")]
ROUTES = [("ORAL","Oral"),("INTRAVENOUS","Intravenous"),("SUBCUTANEOUS","Subcutaneous"),("INTRAMUSCULAR","Intramuscular"),("INHALATION","Inhalation"),("CUTANEOUS","Cutaneous")]
UNITS = [("MG","Milligram","mg"),("G","Gram","g"),("MCG","Microgram","µg"),("ML","Millilitre","ml"),("MG_ML","Milligram per millilitre","mg/ml"),
 ("IU","International unit","IU"),("TABLET","Tablet","tablet"),("CAPSULE","Capsule","capsule")]
SOURCES = [("ERP_FR","ERP France","SAP ERP of the French affiliate"),("ERP_DE","ERP Germany","SAP ERP of the German affiliate"),
 ("REG","Regulatory system","Regulatory information management system"),("CRM","CRM","Field force CRM"),("DIST_MEDIPHAR","Distributor Medipharm","Catalog feed of the wholesaler Medipharm (fictitious)")]
MAPPINGS = [  # source, code set, source code, standard code
 ("ERP_FR","DOSAGE_FORM","CPR","TABLET"),("ERP_FR","DOSAGE_FORM","CPR PELL","FILM_COATED_TABLET"),("ERP_FR","DOSAGE_FORM","GELU","CAPSULE_HARD"),
 ("ERP_FR","DOSAGE_FORM","SUSP BUV","ORAL_SUSPENSION"),("ERP_FR","DOSAGE_FORM","SOL INJ","SOLUTION_FOR_INJECTION"),
 ("ERP_DE","DOSAGE_FORM","TABL","TABLET"),("ERP_DE","DOSAGE_FORM","FTBL","FILM_COATED_TABLET"),("ERP_DE","DOSAGE_FORM","HKP","CAPSULE_HARD"),
 ("ERP_DE","DOSAGE_FORM","SUSP","ORAL_SUSPENSION"),("ERP_DE","DOSAGE_FORM","INJ-LSG","SOLUTION_FOR_INJECTION"),
 ("DIST_MEDIPHAR","DOSAGE_FORM","TAB","TABLET"),("DIST_MEDIPHAR","DOSAGE_FORM","CAPS","CAPSULE_HARD"),
 ("ERP_FR","COUNTRY","FRA","FR"),("ERP_FR","COUNTRY","BEL","BE"),("ERP_DE","COUNTRY","D","DE"),("ERP_DE","COUNTRY","A","AT"),("ERP_DE","COUNTRY","CH","CH"),
 ("CRM","SPECIALTY","CARDIO","CARDIOLOGY"),("CRM","SPECIALTY","MG","GENERAL_PRACTICE"),("CRM","SPECIALTY","ONCO","ONCOLOGY"),("CRM","SPECIALTY","PHARM_HOSP","HOSPITAL_PHARMACY"),
 ("CRM","HCO_TYPE","HOSP","HOSPITAL"),("CRM","HCO_TYPE","PHIE","PHARMACY"),("CRM","HCO_TYPE","GROSS","WHOLESALER"),
 ("ERP_FR","UNIT","MG","MG"),("ERP_FR","UNIT","ML","ML"),("ERP_DE","UNIT","MG","MG"),("ERP_DE","UNIT","ML","ML"),
 ("REG","PRODUCT_CLASSIFICATION","N02BE","N02BE"),("REG","ROUTE","PO","ORAL"),("REG","ROUTE","IV","INTRAVENOUS")]
PROPOSED_MAPPING = ("DIST_MEDIPHAR","DOSAGE_FORM","SOL BUV","ORAL_SOLUTION")

def code(c, name, desc="", status="ACTIVE", valid_to=None, **extra):
    r = {"Code": c, "Name": name}
    if desc: r["Description"] = desc
    r["ValidFrom"] = "2020-01-01"
    if valid_to: r["ValidTo"] = valid_to
    r["Status"] = status
    r.update(extra)
    return r

data = {}
data["Language"] = [code(c, n) for c, n in LANGS]
# UN M49 geographic hierarchy (3 levels: world, continent, sub-region) covering the countries of the dataset.
REGIONS = [  # code, name, level, parent
 ("001","World",1,None), ("150","Europe",2,"001"), ("019","Americas",2,"001"), ("142","Asia",2,"001"), ("009","Oceania",2,"001"),
 ("155","Western Europe",3,"150"), ("154","Northern Europe",3,"150"), ("039","Southern Europe",3,"150"), ("151","Eastern Europe",3,"150"),
 ("021","Northern America",3,"019"), ("419","Latin America and the Caribbean",3,"019"), ("030","Eastern Asia",3,"142"),
 ("034","Southern Asia",3,"142"), ("053","Australia and New Zealand",3,"009")]
COUNTRY_REGION = {"AT":"155","BE":"155","CH":"155","DE":"155","FR":"155","LU":"155","NL":"155","DK":"154","FI":"154","GB":"154","IE":"154",
 "NO":"154","SE":"154","ES":"039","GR":"039","IT":"039","PT":"039","SI":"039","BG":"151","CZ":"151","HU":"151","PL":"151","RO":"151",
 "SK":"151","CA":"021","US":"021","BR":"419","JP":"030","CN":"030","IN":"034","AU":"053"}
NOT_APPROVED = {"BR", "CN", "IN"}  # markets not opened: REF-004 eligibility
data["Country"] = [code(c[0], c[3], Iso3=c[1], NumericCode=c[2], ApprovedForBusiness=c[0] not in NOT_APPROVED, ApprovedForBusinessFrom="2020-01-01", FID_Region=COUNTRY_REGION[c[0]]) for c in COUNTRIES]
data["Region"] = [dict(code(c, n, Level=l), **({"FID_Parent": p} if p else {})) for c, n, l, p in REGIONS]
data["Currency"] = [code(c, n, MinorUnits=m, Symbol=s) for c, n, m, s in CURRENCIES]
data["SalesChannel"] = [code(c, n) for c, n in SALES_CHANNELS]
data["Specialty"] = [code(s[0], s[1]) for s in SPECIALTIES]
data["HcoType"] = [code(c, n) for c, n in HCO_TYPES]
parent = lambda c: None if len(c) == 1 else max((p[0] for p in CLASSIFICATION if c.startswith(p[0]) and len(p[0]) < len(c)), key=len)
data["ProductClassification"] = [dict(code(c[0], c[1], CLASS_DESC[c[0]]), **({"FID_Parent": parent(c[0])} if parent(c[0]) else {})) for c in CLASSIFICATION] + [
    dict(code(PROPOSED_NODE[0], PROPOSED_NODE[1], "Proposed by the steward; waiting for the data owner's approval.", status="PROPOSED"), FID_Parent="N02B")]
data["DosageForm"] = [code(d[0], d[1]) for d in DOSAGE_FORMS]
data["RouteOfAdministration"] = [code(c, n) for c, n in ROUTES]
data["UnitOfMeasure"] = [code(c, n, Symbol=s) for c, n, s in UNITS]
data["UnitOfMeasure"][5]["ValidTo"] = SOON   # IU expires soon: shown on the overview dashboard
LANG_COLS = ["fr", "de", "es", "it"]
def tr(rows, idx_name, fid):
    out = []
    for r in rows:
        for i, lang in enumerate(LANG_COLS):
            out.append({fid: r[0], "FID_Language": lang, "Label": r[idx_name + 1 + i]})
    return out
data["CountryTranslation"] = tr([(c[0], c[3], c[4], c[5], c[6], c[7]) for c in COUNTRIES], 1, "FID_Country")
data["ProductClassificationTranslation"] = tr(CLASSIFICATION + [PROPOSED_NODE], 1, "FID_ProductClassification")
data["DosageFormTranslation"] = tr(DOSAGE_FORMS, 1, "FID_DosageForm")
data["SpecialtyTranslation"] = tr(SPECIALTIES, 1, "FID_Specialty")
data["SourceSystem"] = [{"Code": c, "Name": n, "Description": d} for c, n, d in SOURCES]
data["SourceCodeMapping"] = [{"FID_SourceSystem": s, "CodeSet": cs, "SourceCode": sc, "StandardCode": st, "ValidFrom": "2020-01-01", "Status": "ACTIVE"}
                             for s, cs, sc, st in MAPPINGS] + [
    {"FID_SourceSystem": PROPOSED_MAPPING[0], "CodeSet": PROPOSED_MAPPING[1], "SourceCode": PROPOSED_MAPPING[2], "StandardCode": PROPOSED_MAPPING[3],
     "ValidFrom": datetime.date.today().isoformat(), "Status": "PROPOSED"}]

ORDER = ["Language", "Region", "Country", "Currency", "SalesChannel", "Specialty", "HcoType", "ProductClassification", "DosageForm",
         "RouteOfAdministration", "UnitOfMeasure", "CountryTranslation", "ProductClassificationTranslation", "DosageFormTranslation",
         "SpecialtyTranslation", "SourceSystem", "SourceCodeMapping"]
os.makedirs(OUT_CSV, exist_ok=True); os.makedirs(os.path.dirname(OUT_JSON), exist_ok=True)
for i, e in enumerate(ORDER, 1):
    rows = data[e]; cols = list(dict.fromkeys(k for r in rows for k in r))
    with open(os.path.join(OUT_CSV, f"{i:02d}-{e}.csv"), "w", encoding="utf-8", newline="") as f:
        wr = csv.DictWriter(f, fieldnames=cols); wr.writeheader(); wr.writerows(rows)
counts = ", ".join(f"{e} {len(data[e])}" for e in ORDER)
payload = {"action": "CREATE_LOAD_AND_SUBMIT", "programName": "curl",
           "loadDescription": f"ReferenceData demo data, publisher STD ({counts})", "jobName": "INTEGRATE_ALL",
           "persistOptions": {"responsePayload": "SUMMARY", "persistMode": "ALWAYS", "defaultPublisherId": "STD", "missingIdBehavior": "GENERATE",
                              "optionsPerEntity": {e: {"enrichers": [], "validations": []} for e in ORDER}},
           "persistRecords": {e: data[e] for e in ORDER}}
with open(OUT_JSON, "w", encoding="utf-8") as f:
    json.dump(payload, f, ensure_ascii=False, indent=2)
print(counts)
